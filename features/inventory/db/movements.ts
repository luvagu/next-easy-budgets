import { db } from '@/drizzle/db'
import { InventoryMovementsTable, SalesInvoicesTable } from '@/drizzle/schema'
import type { InventoryMovementReason } from '@/drizzle/schema/inventory'
import { and, desc, eq, sql } from 'drizzle-orm'
import { revalidateInventoryCache } from './cache'

export type MovementInput = {
	itemId: string
	/** Units added (positive) or removed (negative). */
	delta: number
	reason: InventoryMovementReason
	note?: string | null
	invoiceId?: string | null
}

/**
 * A statement that records stock movements. It reads `stock_after` from the
 * item row when it runs, so put it in the same `db.batch` right AFTER the
 * statements that changed the stock (and after the invoice insert, which the
 * movement points at).
 */
export function recordMovements(userId: string, rows: MovementInput[]) {
	return db.execute(sql`
		INSERT INTO inventory_movements
			(clerk_user_id, item_id, delta, stock_after, reason, note, invoice_id)
		SELECT ${userId}, i.id, m.delta, i.stock_qty, m.reason, m.note, m.invoice_id
		FROM (VALUES ${sql.join(
			rows.map(
				row =>
					sql`(${row.itemId}::uuid, ${row.delta}::int, ${row.reason}::text, ${row.note ?? null}::text, ${row.invoiceId ?? null}::uuid)`,
			),
			sql`, `,
		)}) AS m(item_id, delta, reason, note, invoice_id)
		INNER JOIN inventory_items i
			ON i.id = m.item_id AND i.clerk_user_id = ${userId}
	`)
}

/**
 * Sets the counted stock of an item and records the difference, in one
 * statement (the old value is locked, so two corrections cannot interleave).
 * Returns null when the item does not exist.
 */
export async function adjustStock({
	id,
	userId,
	newQty,
	note,
}: {
	id: string
	userId: string
	newQty: number
	note?: string | null
}) {
	const result = await db.execute<{
		before: number | null
		after: number | null
	}>(sql`
		WITH old AS (
			SELECT stock_qty FROM inventory_items
			WHERE id = ${id}::uuid AND clerk_user_id = ${userId}
			FOR UPDATE
		),
		upd AS (
			UPDATE inventory_items
			SET stock_qty = ${newQty}::int, updated_at = now()
			WHERE id = ${id}::uuid AND clerk_user_id = ${userId}
			RETURNING stock_qty
		),
		ins AS (
			INSERT INTO inventory_movements
				(clerk_user_id, item_id, delta, stock_after, reason, note)
			SELECT ${userId}, ${id}::uuid, ${newQty}::int - old.stock_qty, ${newQty}::int, 'adjustment', ${note ?? null}::text
			FROM old
			WHERE old.stock_qty <> ${newQty}::int
			RETURNING id
		)
		SELECT (SELECT stock_qty FROM old) AS before, (SELECT stock_qty FROM upd) AS after
	`)

	const row = result.rows[0]
	if (!row || row.after == null || row.before == null) return null

	revalidateInventoryCache({ id, userId })

	return { before: Number(row.before), after: Number(row.after) }
}

/** Newest first; `invoiceNumber` is set for sale, refund and cancel rows. */
export async function getItemMovements(
	userId: string,
	itemId: string,
	limit = 50,
) {
	return db
		.select({
			id: InventoryMovementsTable.id,
			delta: InventoryMovementsTable.delta,
			stockAfter: InventoryMovementsTable.stockAfter,
			reason: InventoryMovementsTable.reason,
			note: InventoryMovementsTable.note,
			invoiceNumber: SalesInvoicesTable.invoiceNumber,
			createdAt: InventoryMovementsTable.createdAt,
		})
		.from(InventoryMovementsTable)
		.leftJoin(
			SalesInvoicesTable,
			eq(InventoryMovementsTable.invoiceId, SalesInvoicesTable.id),
		)
		.where(
			and(
				eq(InventoryMovementsTable.clerkUserId, userId),
				eq(InventoryMovementsTable.itemId, itemId),
			),
		)
		.orderBy(
			desc(InventoryMovementsTable.createdAt),
			desc(InventoryMovementsTable.id),
		)
		.limit(limit)
}
