import { db } from '@/drizzle/db'
import {
	InventoryItemsTable,
	SaleLineItemsTable,
	SalesInvoicesTable,
} from '@/drizzle/schema'
import {
	and,
	asc,
	desc,
	eq,
	gte,
	inArray,
	notInArray,
	sql,
	count,
} from 'drizzle-orm'
import { cacheTag } from 'next/dist/server/use-cache/cache-tag'
import {
	getInventoryGlobalTag,
	getInventoryItemIdTag,
	getUserInventoryTag,
	revalidateInventoryCache,
} from './cache'
import { getPgErrorCode, PG_UNDEFINED_FUNCTION } from '../lib/pgError'
import { recordMovements } from './movements'
import { randomUUID } from 'node:crypto'
import {
	LOW_STOCK_THRESHOLD,
	type StockCounts,
	type StockFilter,
} from '../lib/stock'

// ─── CRUD ────────────────────────────────────────────────────────

export async function createItem(
	data: typeof InventoryItemsTable.$inferInsert,
) {
	const id = data.id ?? randomUUID()
	const insert = db
		.insert(InventoryItemsTable)
		.values({ ...data, id })
		.returning()

	// Starting stock is the first line of the item's history
	const [[newItem]] =
		(data.stockQty ?? 0) > 0
			? await db.batch([
					insert,
					recordMovements(data.clerkUserId, [
						{ itemId: id, delta: data.stockQty ?? 0, reason: 'opening' },
					]),
				])
			: [await insert]

	revalidateInventoryCache({ id: newItem.id, userId: data.clerkUserId })

	return newItem
}

export async function updateItem(
	data: Partial<typeof InventoryItemsTable.$inferInsert>,
	{ id, userId }: { id: string; userId: string },
) {
	const { rowCount } = await db
		.update(InventoryItemsTable)
		.set(data)
		.where(
			and(
				eq(InventoryItemsTable.id, id),
				eq(InventoryItemsTable.clerkUserId, userId),
			),
		)

	const isSuccess = rowCount > 0

	if (isSuccess) {
		revalidateInventoryCache({ id, userId })
	}

	return isSuccess
}

export async function deleteItem({
	id,
	userId,
}: {
	id: string
	userId: string
}) {
	// Guard: refuse deletion if any sale line items reference this item
	const [{ txCount }] = await db
		.select({ txCount: count() })
		.from(SaleLineItemsTable)
		.where(eq(SaleLineItemsTable.itemId, id))

	if (txCount > 0) {
		throw new Error(
			`Cannot delete: this item has ${txCount} recorded sale transaction(s). Cancel or return the sale first.`,
		)
	}

	const { rowCount } = await db
		.delete(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.id, id),
				eq(InventoryItemsTable.clerkUserId, userId),
			),
		)

	const isDeleted = rowCount > 0

	if (isDeleted) {
		revalidateInventoryCache({ id, userId })
	}

	return isDeleted
}

/**
 * Deletes several items. Items with recorded sales are kept (they would break
 * the history); the result says which ones were skipped.
 */
export async function deleteItems({
	ids,
	userId,
}: {
	ids: string[]
	userId: string
}) {
	if (ids.length === 0) return { deleted: 0, skipped: 0, skippedIds: [] }

	const sold = await db
		.selectDistinct({ itemId: SaleLineItemsTable.itemId })
		.from(SaleLineItemsTable)
		.where(inArray(SaleLineItemsTable.itemId, ids))
	const soldIds = new Set(sold.map(row => row.itemId))
	const deletable = ids.filter(id => !soldIds.has(id))

	if (deletable.length > 0) {
		await db
			.delete(InventoryItemsTable)
			.where(
				and(
					inArray(InventoryItemsTable.id, deletable),
					eq(InventoryItemsTable.clerkUserId, userId),
				),
			)
		revalidateInventoryCache({ id: deletable[0], userId })
	}

	return {
		deleted: deletable.length,
		skipped: ids.length - deletable.length,
		/** Items kept because they have sales (the caller can offer to archive). */
		skippedIds: ids.filter(id => soldIds.has(id)),
	}
}

/** Archives or restores several items. Returns how many changed. */
export async function setItemsArchived({
	ids,
	archived,
	userId,
}: {
	ids: string[]
	archived: boolean
	userId: string
}) {
	if (ids.length === 0) return 0

	const { rowCount } = await db
		.update(InventoryItemsTable)
		.set({ isArchived: archived })
		.where(
			and(
				inArray(InventoryItemsTable.id, ids),
				eq(InventoryItemsTable.clerkUserId, userId),
			),
		)

	revalidateInventoryCache({ id: ids[0], userId })

	return rowCount ?? 0
}

/** Moves several items to a category (both must belong to the user). */
export async function moveItemsToCategory({
	ids,
	categoryId,
	userId,
}: {
	ids: string[]
	categoryId: string
	userId: string
}) {
	if (ids.length === 0) return 0

	const { rowCount } = await db
		.update(InventoryItemsTable)
		.set({ categoryId })
		.where(
			and(
				inArray(InventoryItemsTable.id, ids),
				eq(InventoryItemsTable.clerkUserId, userId),
			),
		)

	revalidateInventoryCache({ id: ids[0], userId })

	return rowCount ?? 0
}

// ─── QUERIES ─────────────────────────────────────────────────────

export async function getItemById({
	id,
	userId,
}: {
	id: string
	userId: string
}) {
	'use cache'

	cacheTag(getInventoryItemIdTag(id))

	return await db.query.InventoryItemsTable.findFirst({
		where: (fields, { and, eq }) =>
			and(eq(fields.id, id), eq(fields.clerkUserId, userId)),
		with: { category: true },
	})
}

/** SQL: the low-stock threshold of a row (its reorder level, else the default). */
const lowLevelSql = sql`COALESCE(${InventoryItemsTable.reorderLevel}, ${LOW_STOCK_THRESHOLD})`

export type ItemFilters = {
	categoryId?: string
	brand?: string
	search?: string
	/** Only low (1..threshold) or out-of-stock (0) items. */
	stock?: StockFilter
	/** Only these items (the sale basket). */
	ids?: string[]
	/**
	 * `true` lists only archived items; otherwise archived ones are left out.
	 * `'any'` (explicit ids only) matches both, so archived items can be
	 * restored or deleted by id.
	 */
	archived?: boolean | 'any'
}

/** WHERE clause shared by the list, the tab counts and bulk selections. */
function buildItemConditions(
	userId: string,
	{ categoryId, brand, search, stock, ids, archived }: ItemFilters,
	useUnaccent: boolean,
	withStock = true,
) {
	const term = search?.trim() ?? ''
	const conditions = [eq(InventoryItemsTable.clerkUserId, userId)]
	if (archived !== 'any') {
		conditions.push(eq(InventoryItemsTable.isArchived, archived === true))
	}

	if (ids) {
		// An empty list matches nothing (inArray with [] is invalid SQL)
		conditions.push(
			ids.length > 0 ? inArray(InventoryItemsTable.id, ids) : sql`false`,
		)
	}
	if (withStock && stock === 'out') {
		conditions.push(eq(InventoryItemsTable.stockQty, 0))
	}
	if (withStock && stock === 'low') {
		conditions.push(
			sql`(${InventoryItemsTable.stockQty} > 0 AND ${InventoryItemsTable.stockQty} <= ${lowLevelSql})`,
		)
	}
	if (categoryId) {
		conditions.push(eq(InventoryItemsTable.categoryId, categoryId))
	}
	if (brand) {
		conditions.push(eq(InventoryItemsTable.brand, brand))
	}
	if (term.length > 0) {
		const pattern = `%${term}%`
		// `unaccent` ignores accents ("cafe" finds "café"). It needs the
		// extension (CREATE EXTENSION IF NOT EXISTS unaccent); without it
		// the search still works, just accent-sensitive.
		conditions.push(
			useUnaccent
				? sql`(unaccent(${InventoryItemsTable.name}) ILIKE unaccent(${pattern}) OR unaccent(COALESCE(${InventoryItemsTable.brand}, '')) ILIKE unaccent(${pattern}) OR COALESCE(${InventoryItemsTable.sku}, '') ILIKE ${pattern})`
				: sql`(${InventoryItemsTable.name} ILIKE ${pattern} OR COALESCE(${InventoryItemsTable.brand}, '') ILIKE ${pattern} OR COALESCE(${InventoryItemsTable.sku}, '') ILIKE ${pattern})`,
		)
	}

	return and(...conditions)
}

/** A bulk selection: explicit ids, or "everything matching these filters". */
export type ItemSelection =
	{ ids: string[] } | { filters: ItemFilters; excludedIds: string[] }

/**
 * Resolves a selection to the user's items (never more than `cap`; `tooMany`
 * says the selection was larger). Not cached: bulk actions need fresh rows.
 */
export async function getItemsBySelection(
	userId: string,
	selection: ItemSelection,
	cap: number,
) {
	const run = async (useUnaccent: boolean) => {
		const base =
			'ids' in selection
				? buildItemConditions(
						userId,
						{ ids: selection.ids, archived: 'any' },
						useUnaccent,
					)
				: buildItemConditions(userId, selection.filters, useUnaccent)
		const excluded = 'ids' in selection ? [] : selection.excludedIds
		const where =
			excluded.length > 0
				? and(base, notInArray(InventoryItemsTable.id, excluded))
				: base

		const rows = await db.query.InventoryItemsTable.findMany({
			where,
			with: { category: true },
			orderBy: [
				desc(InventoryItemsTable.createdAt),
				asc(InventoryItemsTable.id),
			],
			limit: cap + 1,
		})

		return { items: rows.slice(0, cap), tooMany: rows.length > cap }
	}

	const term =
		'ids' in selection ? '' : (selection.filters.search?.trim() ?? '')
	try {
		return await run(true)
	} catch (error) {
		if (term.length > 0 && getPgErrorCode(error) === PG_UNDEFINED_FUNCTION) {
			return await run(false)
		}
		throw error
	}
}

export type ItemSortKey = 'name' | 'stockQty' | 'salePrice'

export async function getItemsByUser(
	userId: string,
	{
		limit = 50,
		offset = 0,
		categoryId,
		brand,
		search,
		stock,
		ids,
		archived,
		sortBy,
		sortDir = 'asc',
	}: {
		limit?: number
		offset?: number
		categoryId?: string
		brand?: string
		search?: string
		/** Only low (1..threshold) or out-of-stock (0) items. */
		stock?: StockFilter
		/** Only these items (the sale basket). */
		ids?: string[]
		/** Only archived items (default: only the others). */
		archived?: boolean
		sortBy?: ItemSortKey
		sortDir?: 'asc' | 'desc'
	} = {},
) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const term = search?.trim() ?? ''

	// `withStock` is false for the tab counts, which ignore the stock filter
	const buildConditions = (useUnaccent: boolean, withStock = true) =>
		buildItemConditions(
			userId,
			{ categoryId, brand, search: term, stock, ids, archived },
			useUnaccent,
			withStock,
		)

	// The primary sort first, then newest, then id, so pages never overlap
	const direction = sortDir === 'desc' ? desc : asc
	const orderBy = [
		...(sortBy === 'name'
			? [direction(sql`lower(${InventoryItemsTable.name})`)]
			: sortBy === 'stockQty'
				? [direction(InventoryItemsTable.stockQty)]
				: sortBy === 'salePrice'
					? [direction(InventoryItemsTable.baseSalePriceUsd)]
					: []),
		desc(InventoryItemsTable.createdAt),
		asc(InventoryItemsTable.id),
	]

	const run = async (useUnaccent: boolean) => {
		const where = buildConditions(useUnaccent)
		const [items, countResult, stockRows, archivedRows] = await Promise.all([
			db.query.InventoryItemsTable.findMany({
				where,
				with: { category: true },
				orderBy,
				limit,
				offset,
			}),
			db.select({ count: count() }).from(InventoryItemsTable).where(where),
			// One query for the tab counts (same filters, minus the stock one)
			db
				.select({
					all: count(),
					low: sql<number>`count(*) filter (where ${InventoryItemsTable.stockQty} > 0 and ${InventoryItemsTable.stockQty} <= ${lowLevelSql})`,
					out: sql<number>`count(*) filter (where ${InventoryItemsTable.stockQty} = 0)`,
				})
				.from(InventoryItemsTable)
				.where(
					// Always the active items, also while the Archived tab is open
					buildItemConditions(
						userId,
						{ categoryId, brand, search: term, ids, archived: false },
						useUnaccent,
						false,
					),
				),
			// Archived items that match the same filters (the "Archived" tab)
			db
				.select({ count: count() })
				.from(InventoryItemsTable)
				.where(
					buildItemConditions(
						userId,
						{ categoryId, brand, search: term, archived: true },
						useUnaccent,
						false,
					),
				),
		])

		const stockCounts: StockCounts = {
			all: stockRows[0].all,
			low: Number(stockRows[0].low),
			out: Number(stockRows[0].out),
			archived: archivedRows[0].count,
		}

		return { items, totalCount: countResult[0].count, stockCounts }
	}

	// Errors are not swallowed: the caller shows an error state with a retry
	// instead of an empty list that looks like "no items".
	try {
		return await run(true)
	} catch (error) {
		if (term.length > 0 && getPgErrorCode(error) === PG_UNDEFINED_FUNCTION) {
			return await run(false)
		}
		throw error
	}
}

export async function getItemsCount(
	userId: string,
	{ categoryId }: { categoryId?: string } = {},
) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const conditions = [eq(InventoryItemsTable.clerkUserId, userId)]

	if (categoryId) {
		conditions.push(eq(InventoryItemsTable.categoryId, categoryId))
	}

	const [result] = await db
		.select({ count: count() })
		.from(InventoryItemsTable)
		.where(and(...conditions))

	return result.count
}

export async function getDistinctBrands(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const rows = await db
		.selectDistinct({ brand: InventoryItemsTable.brand })
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				sql`${InventoryItemsTable.brand} IS NOT NULL`,
			),
		)
		.orderBy(InventoryItemsTable.brand)

	return rows.map(r => r.brand).filter(Boolean) as string[]
}

export async function getBrandsWithItemCount(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const rows = await db
		.select({
			brand: InventoryItemsTable.brand,
			itemCount: count(InventoryItemsTable.id),
		})
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				sql`${InventoryItemsTable.brand} IS NOT NULL`,
			),
		)
		.groupBy(InventoryItemsTable.brand)
		.orderBy(InventoryItemsTable.brand)

	return rows.filter(r => r.brand !== null) as {
		brand: string
		itemCount: number
	}[]
}

export async function renameBrand({
	oldName,
	newName,
	userId,
}: {
	oldName: string
	newName: string
	userId: string
}) {
	const { rowCount } = await db
		.update(InventoryItemsTable)
		.set({ brand: newName.trim(), updatedAt: new Date() })
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				eq(InventoryItemsTable.brand, oldName),
			),
		)

	if (rowCount > 0) {
		revalidateInventoryCache({ userId })
	}

	return rowCount > 0
}

export async function deleteBrand({
	name,
	userId,
}: {
	name: string
	userId: string
}) {
	const { rowCount } = await db
		.update(InventoryItemsTable)
		.set({ brand: null, updatedAt: new Date() })
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				eq(InventoryItemsTable.brand, name),
			),
		)

	if (rowCount > 0) {
		revalidateInventoryCache({ userId })
	}

	return rowCount
}

// ─── WAC (Weighted Average Cost) ────────────────────────────────

export async function addStock({
	id,
	userId,
	addedQty,
	newCostPerUnit,
}: {
	id: string
	userId: string
	addedQty: number
	newCostPerUnit: number
}) {
	// One UPDATE computes the new quantity, average cost and sale price from the
	// row as it is when the statement runs. (Read, compute in JavaScript, write
	// back would lose one of two additions made at the same time.) Every
	// expression in SET sees the old row, so the new quantity and cost are
	// spelled out again inside the sale price.
	const newQty = sql`(${InventoryItemsTable.stockQty} + ${addedQty}::int)`
	const newCost = sql`(CASE WHEN ${newQty} > 0
		THEN round((((${InventoryItemsTable.baseCostUsd} * ${InventoryItemsTable.stockQty}) + (${newCostPerUnit}::double precision * ${addedQty}::int)) / ${newQty})::numeric, 4)
		ELSE ${newCostPerUnit}::numeric END)`

	const update = db
		.update(InventoryItemsTable)
		.set({
			stockQty: sql`${newQty}`,
			baseCostUsd: sql`${newCost}::real`,
			baseSalePriceUsd: sql`round((${newCost} * (1 + ${InventoryItemsTable.profitMarginPct} / 100))::numeric, 2)::real`,
		})
		.where(
			and(
				eq(InventoryItemsTable.id, id),
				eq(InventoryItemsTable.clerkUserId, userId),
			),
		)
		.returning({ id: InventoryItemsTable.id })

	// The movement reads the stock the update left (same batch, right after)
	const [updated] = await db.batch([
		update,
		recordMovements(userId, [
			{ itemId: id, delta: addedQty, reason: 'restock' },
		]),
	])

	if (updated.length === 0) throw new Error('Item not found')

	revalidateInventoryCache({ id, userId })
}

// ─── DUPLICATE DETECTION ────────────────────────────────────────

export async function findSimilarItems(
	userId: string,
	name: string,
	brand?: string,
) {
	const normalizedName = name.trim().toLowerCase()
	const normalizedBrand = brand?.trim().toLowerCase() ?? null

	// Exact match: same name (case-insensitive) regardless of brand or category.
	// Brand is intentionally not required so that same-name/different-brand items
	// are still surfaced as exact duplicates rather than silently created.
	const exactMatches = await db
		.select()
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				sql`LOWER(${InventoryItemsTable.name}) = ${normalizedName}`,
			),
		)

	// Build the set of exact-match IDs so we can exclude them from fuzzy
	const exactIds = exactMatches.map(i => i.id)

	// Fuzzy match: ILIKE name similarity, excluding any row already in exact results.
	// We do NOT filter by brand or category so that cross-category near-duplicates
	// are surfaced for the user to resolve.
	const fuzzyConditions = [
		eq(InventoryItemsTable.clerkUserId, userId),
		sql`(
			LOWER(${InventoryItemsTable.name}) ILIKE ${'%' + normalizedName + '%'}
			OR ${normalizedName} ILIKE '%' || LOWER(${InventoryItemsTable.name}) || '%'
		)`,
	]

	// Also include brand-only similarity if a brand was provided
	if (normalizedBrand) {
		fuzzyConditions[1] = sql`(
			LOWER(${InventoryItemsTable.name}) ILIKE ${'%' + normalizedName + '%'}
			OR ${normalizedName} ILIKE '%' || LOWER(${InventoryItemsTable.name}) || '%'
			OR LOWER(COALESCE(${InventoryItemsTable.brand}, '')) ILIKE ${'%' + normalizedBrand + '%'}
		)`
	}

	// Exclude items already returned as exact matches
	if (exactIds.length > 0) {
		fuzzyConditions.push(
			sql`${InventoryItemsTable.id} NOT IN (${sql.join(
				exactIds.map(id => sql`${id}`),
				sql`, `,
			)})`,
		)
	}

	const fuzzyMatches = await db
		.select()
		.from(InventoryItemsTable)
		.where(and(...fuzzyConditions))
		.limit(5)

	return { exact: exactMatches, fuzzy: fuzzyMatches }
}

// ─── DASHBOARD STATS ────────────────────────────────────────────

export async function getTotalInventoryValue(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const [result] = await db
		.select({
			total: sql<number>`COALESCE(SUM(${InventoryItemsTable.stockQty} * ${InventoryItemsTable.baseCostUsd}), 0)`,
		})
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				eq(InventoryItemsTable.isArchived, false),
				sql`${InventoryItemsTable.stockQty} > 0`,
			),
		)

	return Number(result.total)
}

/**
 * Profit of a sale line after refunds: profit per unit × units not refunded.
 * Shared by the monthly total and the top items so both agree (and both skip
 * cancelled invoices).
 */
const netLineProfit = sql`(
	(${SaleLineItemsTable.lineProfitUsd} / NULLIF(${SaleLineItemsTable.qty}, 0))
	* (${SaleLineItemsTable.qty} - ${SaleLineItemsTable.refundedQty})
)`

export async function getGrossProfitMTD(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const now = new Date()
	const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

	// Profit per line = profit_per_unit × (qty - refundedQty), excludes cancelled invoices
	const [result] = await db
		.select({
			total: sql<number>`COALESCE(SUM(${netLineProfit}), 0)`,
		})
		.from(SaleLineItemsTable)
		.innerJoin(
			SalesInvoicesTable,
			eq(SaleLineItemsTable.invoiceId, SalesInvoicesTable.id),
		)
		.where(
			and(
				eq(SalesInvoicesTable.clerkUserId, userId),
				gte(SalesInvoicesTable.createdAt, firstOfMonth),
				sql`${SalesInvoicesTable.status} != 'cancelled'`,
			),
		)

	return Number(result.total)
}

export async function getProjectedRevenue(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const [result] = await db
		.select({
			total: sql<number>`COALESCE(SUM(${InventoryItemsTable.stockQty} * ${InventoryItemsTable.baseSalePriceUsd}), 0)`,
		})
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				eq(InventoryItemsTable.isArchived, false),
				sql`${InventoryItemsTable.stockQty} > 0`,
			),
		)

	return Number(result.total)
}

export async function getTotalSalesAllTime(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const [result] = await db
		.select({
			total: sql<number>`COALESCE(SUM(${SalesInvoicesTable.totalAmountUsd}), 0)`,
		})
		.from(SalesInvoicesTable)
		.where(
			and(
				eq(SalesInvoicesTable.clerkUserId, userId),
				sql`${SalesInvoicesTable.status} != 'cancelled'`,
			),
		)

	return Number(result.total)
}

export async function getLowStockCount(userId: string) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const [result] = await db
		.select({ count: count() })
		.from(InventoryItemsTable)
		.where(
			and(
				eq(InventoryItemsTable.clerkUserId, userId),
				eq(InventoryItemsTable.isArchived, false),
				sql`(${InventoryItemsTable.stockQty} > 0 AND ${InventoryItemsTable.stockQty} <= ${lowLevelSql})`,
			),
		)

	return result.count
}

export async function getTopPerformingItems(
	userId: string,
	{ limit = 3 }: { limit?: number } = {},
) {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const rows = await db
		.select({
			itemId: SaleLineItemsTable.itemId,
			itemName: InventoryItemsTable.name,
			totalProfit: sql<number>`COALESCE(SUM(${netLineProfit}), 0)`,
			totalSold: sql<number>`COALESCE(SUM(${SaleLineItemsTable.qty} - ${SaleLineItemsTable.refundedQty}), 0)`,
		})
		.from(SaleLineItemsTable)
		.innerJoin(
			SalesInvoicesTable,
			eq(SaleLineItemsTable.invoiceId, SalesInvoicesTable.id),
		)
		.innerJoin(
			InventoryItemsTable,
			eq(SaleLineItemsTable.itemId, InventoryItemsTable.id),
		)
		.where(
			and(
				eq(SalesInvoicesTable.clerkUserId, userId),
				sql`${SalesInvoicesTable.status} != 'cancelled'`,
			),
		)
		.groupBy(SaleLineItemsTable.itemId, InventoryItemsTable.name)
		.orderBy(desc(sql`SUM(${netLineProfit})`))
		.limit(limit)

	return rows.map(r => ({
		itemId: r.itemId,
		itemName: r.itemName,
		totalProfit: Number(r.totalProfit),
		totalSold: Number(r.totalSold),
	}))
}
