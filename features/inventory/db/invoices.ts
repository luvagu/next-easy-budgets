import { db } from '@/drizzle/db'
import {
	InventoryItemsTable,
	LoansTable,
	SaleLineItemsTable,
	SalesInvoicesTable,
} from '@/drizzle/schema'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { cacheTag } from 'next/dist/server/use-cache/cache-tag'
import {
	getInvoiceIdTag,
	getInvoicesGlobalTag,
	getUserInvoicesTag,
	revalidateInvoicesCache,
} from './cache'
import { revalidateInventoryCache } from './cache'
import { revalidateLoansCache } from '@/features/loans/db/cache'
import { createLoan, deleteLoan, updateLoan } from '@/features/loans/db/loans'
import { INVOICE_NUM_PREFIX } from '../constants/constants'
import { capitalizeCustomerName } from '@/lib/utils'
import { toDateString } from '@/lib/dates'
import { randomUUID } from 'node:crypto'
import { roundCents } from '../lib/money'
import { recordMovements } from './movements'
import { getPgErrorCode, PG_DIVISION_BY_ZERO } from '../lib/pgError'

type SaleLineItemInput = {
	itemId: string
	qty: number
}

type RegisterSaleInput = {
	userId: string
	customerName: string
	deliveryChargeUsd: number
	discountType: 'pct' | 'fixed'
	discountValue: number
	isCreditSale: boolean
	paymentDueDate: Date
	items: SaleLineItemInput[]
}

export async function registerSale({
	userId,
	customerName,
	deliveryChargeUsd,
	discountType,
	discountValue,
	isCreditSale,
	paymentDueDate,
	items,
}: RegisterSaleInput) {
	// 0. One line per item (the same item sent twice is summed)
	const wanted = new Map<string, number>()
	for (const li of items) {
		wanted.set(li.itemId, (wanted.get(li.itemId) ?? 0) + li.qty)
	}
	const lines = [...wanted].map(([itemId, qty]) => ({ itemId, qty }))

	// 1. Fetch all selected items upfront (SELECT, outside the batch)
	const dbItems = await db
		.select()
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				inArray(
					InventoryItemsTable.id,
					lines.map(i => i.itemId),
				),
			),
		)

	// 2. Early, friendly stock check. The real guard is in the batch below,
	//    because the stock can change between this read and the write.
	for (const lineItem of lines) {
		const dbItem = dbItems.find(i => i.id === lineItem.itemId)
		if (!dbItem) throw new Error(`Item ${lineItem.itemId} not found`)
		if (dbItem.isArchived) {
			throw new Error(`${dbItem.name} is archived and cannot be sold`)
		}
		if (dbItem.stockQty < lineItem.qty)
			throw new Error(`Insufficient stock for ${dbItem.name}`)
	}

	// 3. Calculate line totals with combo price evaluation (whole cents)
	const lineItemsData = lines.map(li => {
		const dbItem = dbItems.find(i => i.id === li.itemId)!

		const effectiveSalePrice =
			dbItem.comboQtyThreshold != null &&
			dbItem.comboPriceUsd != null &&
			li.qty >= dbItem.comboQtyThreshold
				? dbItem.comboPriceUsd
				: dbItem.baseSalePriceUsd

		return {
			itemId: li.itemId,
			qty: li.qty,
			snapshotUnitCostUsd: dbItem.baseCostUsd,
			snapshotSalePriceUsd: effectiveSalePrice,
			lineTotalUsd: roundCents(effectiveSalePrice * li.qty),
			lineProfitUsd: roundCents(
				(effectiveSalePrice - dbItem.baseCostUsd) * li.qty,
			),
		}
	})

	const subtotalUsd = roundCents(
		lineItemsData.reduce((sum, li) => sum + li.lineTotalUsd, 0),
	)

	// 4. Apply discount
	const discountAmountUsd = roundCents(
		discountValue <= 0
			? 0
			: discountType === 'pct'
				? subtotalUsd * (discountValue / 100)
				: discountValue,
	)

	const totalAmountUsd = roundCents(
		Math.max(0, subtotalUsd + deliveryChargeUsd - discountAmountUsd),
	)

	// 5. One atomic batch: reserve the stock, insert the invoice, insert the
	//    lines. The reserve statement updates each row only while it still has
	//    enough stock, and fails the whole batch (division by zero) if any row
	//    could not be updated, so a sale can never oversell or leave an invoice
	//    without lines. (A failed batch can still skip an invoice number.)
	const invoiceId = randomUUID()

	const reserveStock = db.execute(sql`
		WITH req(item_id, qty) AS (
			VALUES ${sql.join(
				lines.map(l => sql`(${l.itemId}::uuid, ${l.qty}::int)`),
				sql`, `,
			)}
		),
		upd AS (
			UPDATE inventory_items AS i
			SET stock_qty = i.stock_qty - req.qty, updated_at = now()
			FROM req
			WHERE i.id = req.item_id
				AND i.clerk_user_id = ${userId}
				AND i.stock_qty >= req.qty
			RETURNING i.id
		)
		SELECT 1 / CASE WHEN (SELECT count(*) FROM upd) = ${lines.length}::bigint THEN 1 ELSE 0 END AS ok
	`)

	const insertInvoice = db
		.insert(SalesInvoicesTable)
		.values({
			id: invoiceId,
			clerkUserId: userId,
			customerName: capitalizeCustomerName(customerName),
			subtotalUsd,
			deliveryChargeUsd,
			discountType: discountValue > 0 ? discountType : null,
			discountAmountUsd,
			totalAmountUsd,
		})
		.returning({ invoiceNumber: SalesInvoicesTable.invoiceNumber })

	const insertLines = db
		.insert(SaleLineItemsTable)
		.values(lineItemsData.map(li => ({ ...li, invoiceId })))

	let invoiceNumber: number
	try {
		const [, [invoice]] = await db.batch([
			reserveStock,
			insertInvoice,
			insertLines,
			// Last: it reads the stock left after the reserve, and needs the invoice
			recordMovements(
				userId,
				lines.map(l => ({
					itemId: l.itemId,
					delta: -l.qty,
					reason: 'sale' as const,
					invoiceId,
				})),
			),
		])
		invoiceNumber = invoice.invoiceNumber
	} catch (error) {
		if (getPgErrorCode(error) === PG_DIVISION_BY_ZERO) {
			// Someone else sold the stock first: say which items are short
			const fresh = await db
				.select()
				.from(InventoryItemsTable)
				.where(
					and(
						eq(InventoryItemsTable.clerkUserId, userId),
						inArray(
							InventoryItemsTable.id,
							lines.map(l => l.itemId),
						),
					),
				)
			const short = lines
				.filter(
					l => (fresh.find(i => i.id === l.itemId)?.stockQty ?? 0) < l.qty,
				)
				.map(l => fresh.find(i => i.id === l.itemId)?.name ?? l.itemId)
			throw new Error(
				`Insufficient stock for ${short.length > 0 ? short.join(', ') : 'an item'}`,
			)
		}
		throw error
	}

	// 6. Optionally create a Loan entry (deferred payment) using the invoice number
	let loanId: string | null = null
	if (isCreditSale) {
		try {
			const newLoan = await createLoan({
				clerkUserId: userId,
				name: `${INVOICE_NUM_PREFIX}${invoiceNumber}: ${capitalizeCustomerName(customerName)}`,
				totalDebt: totalAmountUsd,
				bgColor: 'emerald',
				isAgainst: false,
				dueDate: toDateString(paymentDueDate),
			})

			loanId = newLoan.id

			// Link the loan back to the invoice
			await db
				.update(SalesInvoicesTable)
				.set({ loanId })
				.where(eq(SalesInvoicesTable.id, invoiceId))
		} catch (error) {
			// The sale is committed but its loan is not: undo the sale (stock
			// comes back, the invoice is marked cancelled) and report the error
			await cancelSale({ invoiceId, userId }).catch(() => undefined)
			if (loanId) {
				await deleteLoan({ id: loanId, userId }).catch(() => undefined)
			}
			throw error
		}
	}

	// 7. Revalidate caches
	revalidateInventoryCache({ userId })
	revalidateInvoicesCache({ id: invoiceId, userId })
	if (loanId) {
		revalidateLoansCache({ id: loanId, userId })
	}

	return { invoiceId, loanId }
}

export async function cancelSale({
	invoiceId,
	userId,
}: {
	invoiceId: string
	userId: string
}) {
	// 1. Load the invoice with its line items
	const invoice = await db.query.SalesInvoicesTable.findFirst({
		where: (fields, { and, eq }) =>
			and(eq(fields.id, invoiceId), eq(fields.clerkUserId, userId)),
		with: { lineItems: true },
	})

	if (!invoice) throw new Error('Invoice not found')
	if (invoice.status === 'cancelled') throw new Error('Already cancelled')

	// 2. Restore stock for each line item that still has a linked item. Units
	//    already returned by a partial refund are back in stock: not twice.
	const itemsToRestore = invoice.lineItems.filter(
		li => li.itemId != null && li.qty - li.refundedQty > 0,
	)

	const stockRestores = itemsToRestore.map(li =>
		db
			.update(InventoryItemsTable)
			.set({
				stockQty: sql`${InventoryItemsTable.stockQty} + ${li.qty - li.refundedQty}`,
			})
			.where(eq(InventoryItemsTable.id, li.itemId!)),
	)
	const restoreMovements =
		itemsToRestore.length > 0
			? [
					recordMovements(
						userId,
						itemsToRestore.map(li => ({
							itemId: li.itemId!,
							delta: li.qty - li.refundedQty,
							reason: 'cancellation' as const,
							invoiceId,
						})),
					),
				]
			: []

	// 3. Mark invoice as cancelled
	const markCancelled = db
		.update(SalesInvoicesTable)
		.set({ status: 'cancelled', cancelledAt: new Date() })
		.where(eq(SalesInvoicesTable.id, invoiceId))

	if (stockRestores.length > 0) {
		await db.batch([markCancelled, ...stockRestores, ...restoreMovements] as [
			typeof markCancelled,
			...typeof stockRestores,
		])
	} else {
		await markCancelled
	}

	// 4. Delete linked loan if present
	if (invoice.loanId) {
		await deleteLoan({ id: invoice.loanId, userId })
	}

	// 5. Revalidate
	revalidateInventoryCache({ userId })
	revalidateInvoicesCache({ id: invoiceId, userId })
}

type ReturnLineInput = {
	lineItemId: string
	qtyToReturn: number
}

export async function processReturn({
	invoiceId,
	userId,
	items,
}: {
	invoiceId: string
	userId: string
	items: ReturnLineInput[]
}) {
	// 1. Load invoice with full line item data
	const invoice = await db.query.SalesInvoicesTable.findFirst({
		where: (fields, { and, eq }) =>
			and(eq(fields.id, invoiceId), eq(fields.clerkUserId, userId)),
		with: { lineItems: true },
	})

	if (!invoice) throw new Error('Invoice not found')
	if (invoice.status === 'cancelled')
		throw new Error('Invoice already cancelled')
	if (items.length === 0) throw new Error('No items specified')

	// 2. Validate each return line
	for (const ret of items) {
		const li = invoice.lineItems.find(l => l.id === ret.lineItemId)
		if (!li) throw new Error(`Line item ${ret.lineItemId} not in invoice`)
		if (ret.qtyToReturn <= 0) throw new Error('Return qty must be positive')
		const returnable = li.qty - li.refundedQty
		if (ret.qtyToReturn > returnable)
			throw new Error(`Can only return up to ${returnable} of ${li.id}`)
	}

	// 3. Compute new refundedQty per line item and determine new invoice status
	const updatedLineItems = invoice.lineItems.map(li => {
		const ret = items.find(r => r.lineItemId === li.id)
		return {
			...li,
			newRefundedQty: li.refundedQty + (ret?.qtyToReturn ?? 0),
		}
	})

	const allFullyReturned = updatedLineItems.every(
		li => li.newRefundedQty >= li.qty,
	)
	const newStatus = allFullyReturned ? 'cancelled' : 'partial_refund'

	// 3b. Recompute effective invoice total based on remaining (non-returned) qty
	const newSubtotalUsd = updatedLineItems.reduce((sum, li) => {
		const remaining = li.qty - li.newRefundedQty
		return sum + li.snapshotSalePriceUsd * remaining
	}, 0)

	// Recalculate discount against the new subtotal:
	//   pct  → re-apply the original percentage to the new subtotal
	//   fixed → cap at the new subtotal (can't discount more than the order value)
	let newDiscountAmountUsd = 0
	if (invoice.discountAmountUsd > 0 && invoice.discountType) {
		if (invoice.discountType === 'pct' && invoice.subtotalUsd > 0) {
			const originalPct = invoice.discountAmountUsd / invoice.subtotalUsd
			newDiscountAmountUsd = newSubtotalUsd * originalPct
		} else {
			newDiscountAmountUsd = Math.min(invoice.discountAmountUsd, newSubtotalUsd)
		}
	}

	const newTotalAmountUsd = Math.max(
		0,
		newSubtotalUsd + invoice.deliveryChargeUsd - newDiscountAmountUsd,
	)

	// 4. Build the batch — updateInvoice must be first (batch needs ≥ 1 item)
	const updateInvoice = db
		.update(SalesInvoicesTable)
		.set({
			status: newStatus,
			cancelledAt: allFullyReturned ? new Date() : null,
			totalAmountUsd: newTotalAmountUsd,
		})
		.where(eq(SalesInvoicesTable.id, invoiceId))

	const lineItemUpdates = items.map(ret => {
		const li = invoice.lineItems.find(l => l.id === ret.lineItemId)!
		return db
			.update(SaleLineItemsTable)
			.set({ refundedQty: li.refundedQty + ret.qtyToReturn })
			.where(eq(SaleLineItemsTable.id, ret.lineItemId))
	})

	const stockRestores = items.flatMap(ret => {
		const li = invoice.lineItems.find(l => l.id === ret.lineItemId)!
		if (!li.itemId) return []
		return [
			db
				.update(InventoryItemsTable)
				.set({
					stockQty: sql`${InventoryItemsTable.stockQty} + ${ret.qtyToReturn}`,
				})
				.where(eq(InventoryItemsTable.id, li.itemId)),
		]
	})

	const refundMovements = items.flatMap(ret => {
		const li = invoice.lineItems.find(l => l.id === ret.lineItemId)!
		return li.itemId
			? [
					{
						itemId: li.itemId,
						delta: ret.qtyToReturn,
						reason: 'refund' as const,
						invoiceId,
					},
				]
			: []
	})

	await db.batch([
		updateInvoice,
		...lineItemUpdates,
		...stockRestores,
		// After the stock was put back
		...(refundMovements.length > 0
			? [recordMovements(userId, refundMovements)]
			: []),
	] as [typeof updateInvoice, ...typeof lineItemUpdates])

	// 5. Handle linked loan
	if (invoice.loanId) {
		if (allFullyReturned) {
			// Full cancellation — delete the loan entirely
			await deleteLoan({ id: invoice.loanId, userId })
		} else {
			// Partial return — reduce totalDebt to the new invoice total and
			// recompute dueAmount using the same formula as recalculateLoanTotals:
			//   dueAmount = totalDebt - installmensTotal
			const [loanRow] = await db
				.select({ installmensTotal: LoansTable.installmensTotal })
				.from(LoansTable)
				.where(eq(LoansTable.id, invoice.loanId))

			const installmensTotal = loanRow?.installmensTotal ?? 0
			const newDueAmount = newTotalAmountUsd - installmensTotal

			await updateLoan(
				{
					totalDebt: newTotalAmountUsd,
					dueAmount: newDueAmount,
					updatedAt: new Date(),
				},
				{ id: invoice.loanId, userId },
			)
		}
	}

	// 6. Revalidate
	revalidateInventoryCache({ userId })
	revalidateInvoicesCache({ id: invoiceId, userId })

	return { newStatus }
}

// ─── QUERIES ─────────────────────────────────────────────────────

export async function getInvoicesByUser(
	userId: string,
	{ limit = 50, offset = 0 }: { limit?: number; offset?: number } = {},
) {
	'use cache'

	cacheTag(getInvoicesGlobalTag(), getUserInvoicesTag(userId))

	return await db.query.SalesInvoicesTable.findMany({
		where: ({ clerkUserId }, { eq }) => eq(clerkUserId, userId),
		with: {
			lineItems: {
				with: { item: { columns: { name: true, brand: true } } },
			},
			loan: { columns: { id: true, name: true } },
		},
		orderBy: ({ createdAt }, { desc }) => desc(createdAt),
		limit,
		offset,
	})
}

export async function getInvoiceById({
	id,
	userId,
}: {
	id: string
	userId: string
}) {
	'use cache'

	cacheTag(getInvoiceIdTag(id))

	return await db.query.SalesInvoicesTable.findFirst({
		where: (fields, { and, eq }) =>
			and(eq(fields.id, id), eq(fields.clerkUserId, userId)),
		with: {
			lineItems: {
				with: { item: { columns: { name: true, brand: true, unit: true } } },
			},
			loan: true,
		},
	})
}
