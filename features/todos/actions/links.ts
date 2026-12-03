'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { getBudgets } from '@/features/budgets/db/budgets'
import { getLoans } from '@/features/loans/db/loans'
import { getItemsByUser } from '@/features/inventory/db/items'
import { normalizeSearch } from '@/lib/entryStatus'
import { LINK_TYPES, type LinkType } from '../lib/links'

export type LinkOption = { id: string; name: string; detail: string | null }

const MAX_OPTIONS = 15

const InputSchema = z.object({
	type: z.enum(LINK_TYPES),
	query: z.string().max(100),
})

/** Loans, budgets or inventory items the user can link a task to, filtered by name. */
export async function searchLinkTargets(
	type: LinkType,
	query: string,
): Promise<{ error: boolean; options: LinkOption[] }> {
	const { userId } = await auth()
	const parsed = InputSchema.safeParse({ type, query })

	if (!parsed.success || userId == null) return { error: true, options: [] }
	const term = normalizeSearch(parsed.data.query)

	try {
		if (parsed.data.type === 'inventory') {
			const { items } = await getItemsByUser(userId, {
				search: parsed.data.query,
				limit: MAX_OPTIONS,
			})

			return {
				error: false,
				options: items.map(item => ({
					id: item.id,
					name: item.name,
					detail: [item.brand, item.category?.name].filter(Boolean).join(' · '),
				})),
			}
		}

		const entries =
			parsed.data.type === 'loan'
				? (await getLoans(userId)).map(loan => ({
						id: loan.id,
						name: loan.name,
						archived: loan.isArchived,
					}))
				: (await getBudgets(userId)).map(budget => ({
						id: budget.id,
						name: budget.name,
						archived: budget.isArchived,
					}))

		return {
			error: false,
			options: entries
				.filter(
					entry =>
						!entry.archived && normalizeSearch(entry.name).includes(term),
				)
				.slice(0, MAX_OPTIONS)
				.map(entry => ({ id: entry.id, name: entry.name, detail: null })),
		}
	} catch {
		return { error: true, options: [] }
	}
}
