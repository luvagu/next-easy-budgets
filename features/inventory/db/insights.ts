import { db } from '@/drizzle/db'
import {
	InventoryCategoriesTable,
	InventoryItemsTable,
	SaleLineItemsTable,
	SalesInvoicesTable,
} from '@/drizzle/schema'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { cacheTag } from 'next/dist/server/use-cache/cache-tag'
import { getInventoryGlobalTag, getUserInventoryTag } from './cache'
import type { InventoryInsights } from '../types/inventory'

export const INSIGHT_DAYS = 30
export const DEAD_STOCK_DAYS = 60
const DAY_MS = 24 * 60 * 60 * 1000

/** Revenue / profit of a sale line after refunds (units not refunded only). */
const netLineRevenue = sql`(
	(${SaleLineItemsTable.lineTotalUsd} / NULLIF(${SaleLineItemsTable.qty}, 0))
	* (${SaleLineItemsTable.qty} - ${SaleLineItemsTable.refundedQty})
)`
const netLineProfit = sql`(
	(${SaleLineItemsTable.lineProfitUsd} / NULLIF(${SaleLineItemsTable.qty}, 0))
	* (${SaleLineItemsTable.qty} - ${SaleLineItemsTable.refundedQty})
)`

const notCancelled = sql`${SalesInvoicesTable.status} != 'cancelled'`

/** Money columns are `real`: round the float noise to cents. */
const cents = (value: unknown) => Math.round(Number(value ?? 0) * 100) / 100

/** `YYYY-MM-DD` of a date in UTC (the same day boundaries the SQL uses). */
const utcDay = (date: Date) => date.toISOString().slice(0, 10)

export async function getInventoryInsights(
	userId: string,
): Promise<InventoryInsights> {
	'use cache'

	cacheTag(getInventoryGlobalTag(), getUserInventoryTag(userId))

	const now = new Date()
	const since = new Date(now.getTime() - (INSIGHT_DAYS - 1) * DAY_MS)
	const sinceDay = new Date(`${utcDay(since)}T00:00:00.000Z`)
	const deadSince = new Date(now.getTime() - DEAD_STOCK_DAYS * DAY_MS)

	const [dailyRows, categoryRows, deadRows] = await Promise.all([
		// Sales per day, last 30 days (UTC days)
		db
			.select({
				day: sql<string>`to_char((${SalesInvoicesTable.createdAt} at time zone 'UTC')::date, 'YYYY-MM-DD')`,
				revenue: sql<number>`COALESCE(SUM(${netLineRevenue}), 0)`,
				profit: sql<number>`COALESCE(SUM(${netLineProfit}), 0)`,
			})
			.from(SaleLineItemsTable)
			.innerJoin(
				SalesInvoicesTable,
				eq(SaleLineItemsTable.invoiceId, SalesInvoicesTable.id),
			)
			.where(
				and(
					eq(SalesInvoicesTable.clerkUserId, userId),
					gte(SalesInvoicesTable.createdAt, sinceDay),
					notCancelled,
				),
			)
			.groupBy(sql`1`),

		// Realised margin per category over all sales
		db
			.select({
				name: InventoryCategoriesTable.name,
				revenue: sql<number>`COALESCE(SUM(${netLineRevenue}), 0)`,
				profit: sql<number>`COALESCE(SUM(${netLineProfit}), 0)`,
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
			.innerJoin(
				InventoryCategoriesTable,
				eq(InventoryItemsTable.categoryId, InventoryCategoriesTable.id),
			)
			.where(and(eq(SalesInvoicesTable.clerkUserId, userId), notCancelled))
			.groupBy(InventoryCategoriesTable.id, InventoryCategoriesTable.name)
			.orderBy(desc(sql`SUM(${netLineProfit})`)),

		// In stock, added before the window, with no sale inside it
		db
			.select({
				id: InventoryItemsTable.id,
				name: InventoryItemsTable.name,
				stockQty: InventoryItemsTable.stockQty,
				tiedUsd: sql<number>`${InventoryItemsTable.stockQty} * ${InventoryItemsTable.baseCostUsd}`,
			})
			.from(InventoryItemsTable)
			.where(
				and(
					eq(InventoryItemsTable.clerkUserId, userId),
					eq(InventoryItemsTable.isArchived, false),
					sql`${InventoryItemsTable.stockQty} > 0`,
					sql`${InventoryItemsTable.createdAt} < ${deadSince}`,
					sql`NOT EXISTS (
						SELECT 1 FROM ${SaleLineItemsTable}
						INNER JOIN ${SalesInvoicesTable}
							ON ${SaleLineItemsTable.invoiceId} = ${SalesInvoicesTable.id}
						WHERE ${SaleLineItemsTable.itemId} = ${InventoryItemsTable.id}
							AND ${notCancelled}
							AND ${SalesInvoicesTable.createdAt} >= ${deadSince}
					)`,
				),
			)
			.orderBy(
				desc(
					sql`${InventoryItemsTable.stockQty} * ${InventoryItemsTable.baseCostUsd}`,
				),
			),
	])

	// One entry per day, zero where nothing sold
	const byDay = new Map(dailyRows.map(row => [row.day, row]))
	const days = Array.from({ length: INSIGHT_DAYS }, (_, index) => {
		const date = utcDay(new Date(sinceDay.getTime() + index * DAY_MS))
		const row = byDay.get(date)

		return {
			date,
			revenue: cents(row?.revenue),
			profit: cents(row?.profit),
		}
	})

	return {
		sales: {
			days,
			revenue: cents(days.reduce((sum, day) => sum + day.revenue, 0)),
			profit: cents(days.reduce((sum, day) => sum + day.profit, 0)),
		},
		categories: categoryRows
			.map(row => {
				const revenue = cents(row.revenue)
				const profit = cents(row.profit)

				return {
					name: row.name,
					revenue,
					profit,
					marginPct: revenue > 0 ? (profit / revenue) * 100 : 0,
				}
			})
			.slice(0, 5),
		deadStock: {
			days: DEAD_STOCK_DAYS,
			count: deadRows.length,
			tiedUsd: cents(
				deadRows.reduce((sum, row) => sum + Number(row.tiedUsd), 0),
			),
			items: deadRows.slice(0, 5).map(row => ({
				id: row.id,
				name: row.name,
				stockQty: row.stockQty,
				tiedUsd: cents(row.tiedUsd),
			})),
		},
	}
}
