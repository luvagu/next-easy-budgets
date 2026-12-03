'use server'

import { auth } from '@clerk/nextjs/server'
import {
	getItemsByUser,
	getItemsBySelection,
	getDistinctBrands,
	type ItemSortKey,
	type ItemSelection,
} from '../db/items'
import { ItemSelectionSchema } from '../schemas/inventory'
import { getItemMovements } from '../db/movements'
import { getCategoriesByUser } from '../db/categories'
import { MAX_SALE_ITEMS, type StockFilter } from '../lib/stock'

const SORT_KEYS: readonly ItemSortKey[] = ['name', 'stockQty', 'salePrice']

export async function fetchInventoryData(filters?: {
	categoryId?: string
	brand?: string
	search?: string
	stock?: string
	archived?: boolean
	ids?: string[]
	limit?: number
	offset?: number
	sortBy?: string
	sortDir?: 'asc' | 'desc'
}) {
	const { userId } = await auth()
	if (userId == null) return { ok: false as const }

	const sortBy = SORT_KEYS.find(key => key === filters?.sortBy)
	const stock: StockFilter | undefined =
		filters?.stock === 'low' || filters?.stock === 'out'
			? filters.stock
			: undefined
	// Cap the list so a tampered request cannot send an unbounded array
	const ids = filters?.ids?.slice(0, MAX_SALE_ITEMS)

	try {
		const [{ items, totalCount, stockCounts }, categories, brands] =
			await Promise.all([
				getItemsByUser(userId, {
					categoryId: filters?.categoryId,
					brand: filters?.brand,
					search: filters?.search,
					stock,
					archived: filters?.archived === true,
					ids,
					limit: filters?.limit,
					offset: filters?.offset,
					sortBy,
					sortDir: filters?.sortDir === 'desc' ? 'desc' : 'asc',
				}),
				getCategoriesByUser(userId),
				getDistinctBrands(userId),
			])

		return {
			ok: true as const,
			items,
			categories,
			brands,
			totalCount,
			stockCounts,
		}
	} catch (error) {
		// eslint-disable-next-line no-console
		console.error('@@ fetchInventoryData error:', error)

		return { ok: false as const }
	}
}

/** Current data of the items in the sale basket (price and stock are fresh). */
export async function fetchItemsByIds(ids: string[]) {
	const { userId } = await auth()
	if (userId == null) return { ok: false as const }

	const safeIds = ids.slice(0, MAX_SALE_ITEMS)
	if (safeIds.length === 0) return { ok: true as const, items: [] }

	try {
		const { items } = await getItemsByUser(userId, {
			ids: safeIds,
			limit: safeIds.length,
		})

		return { ok: true as const, items }
	} catch (error) {
		// eslint-disable-next-line no-console
		console.error('@@ fetchItemsByIds error:', error)

		return { ok: false as const }
	}
}

/** Most rows a CSV export holds (a guard, far above a real inventory). */
const MAX_EXPORT_ITEMS = 5000

/**
 * The items of a selection (ids, or everything matching the filters) with
 * their category, for the CSV export and for adding a selection to the sale.
 * `tooMany` says the selection was cut at `limit`.
 */
export async function fetchSelectedItems(
	selection: ItemSelection,
	limit = MAX_EXPORT_ITEMS,
) {
	const { userId } = await auth()
	if (userId == null) return { ok: false as const }

	const parsed = ItemSelectionSchema.safeParse(selection)
	if (!parsed.success) return { ok: false as const }

	try {
		const { items, tooMany } = await getItemsBySelection(
			userId,
			parsed.data,
			Math.min(Math.max(1, limit), MAX_EXPORT_ITEMS),
		)

		return { ok: true as const, items, tooMany }
	} catch (error) {
		// eslint-disable-next-line no-console
		console.error('@@ fetchSelectedItems error:', error)

		return { ok: false as const }
	}
}

/** Stock history of one item, newest first. */
export async function fetchItemMovements(itemId: string) {
	const { userId } = await auth()
	if (userId == null || typeof itemId !== 'string') {
		return { ok: false as const }
	}

	try {
		const movements = await getItemMovements(userId, itemId)

		return { ok: true as const, movements }
	} catch (error) {
		// eslint-disable-next-line no-console
		console.error('@@ fetchItemMovements error:', error)

		return { ok: false as const }
	}
}
