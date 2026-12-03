'use server'

import { auth } from '@clerk/nextjs/server'
import {
	getItemsByUser,
	getDistinctBrands,
	type ItemSortKey,
} from '../db/items'
import { getCategoriesByUser } from '../db/categories'

const SORT_KEYS: readonly ItemSortKey[] = ['name', 'stockQty', 'salePrice']

export async function fetchInventoryData(filters?: {
	categoryId?: string
	brand?: string
	search?: string
	limit?: number
	offset?: number
	sortBy?: string
	sortDir?: 'asc' | 'desc'
}) {
	const { userId } = await auth()
	if (userId == null) return { ok: false as const }

	const sortBy = SORT_KEYS.find(key => key === filters?.sortBy)

	try {
		const [{ items, totalCount }, categories, brands] = await Promise.all([
			getItemsByUser(userId, {
				categoryId: filters?.categoryId,
				brand: filters?.brand,
				search: filters?.search,
				limit: filters?.limit,
				offset: filters?.offset,
				sortBy,
				sortDir: filters?.sortDir === 'desc' ? 'desc' : 'asc',
			}),
			getCategoriesByUser(userId),
			getDistinctBrands(userId),
		])

		return { ok: true as const, items, categories, brands, totalCount }
	} catch (error) {
		// eslint-disable-next-line no-console
		console.error('@@ fetchInventoryData error:', error)

		return { ok: false as const }
	}
}
