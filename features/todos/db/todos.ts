import { db } from '@/drizzle/db'
import {
	BudgetsTable,
	InventoryItemsTable,
	LoansTable,
	TodosTable,
} from '@/drizzle/schema'
import {
	and,
	asc,
	desc,
	eq,
	getTableColumns,
	inArray,
	isNotNull,
	sql,
} from 'drizzle-orm'
import { nextOccurrence, type Recurrence } from '../lib/recurrence'
import type { LinkType, TodoLink } from '../lib/links'
import { isPostgresError } from '@/lib/utils'
import { cacheTag } from 'next/cache'
import {
	getTodosGlobalTag,
	getUserTodosTag,
	revalidateTodosCache,
} from './cache'
import { normalizeEntryName } from '@/lib/utils'

/** Everything an undo needs to put a deleted task back exactly as it was. */
const snapshotColumns = {
	id: TodosTable.id,
	name: TodosTable.name,
	completed: TodosTable.completed,
	dueDate: TodosTable.dueDate,
	priority: TodosTable.priority,
	notes: TodosTable.notes,
	recurrence: TodosTable.recurrence,
	loanId: TodosTable.loanId,
	budgetId: TodosTable.budgetId,
	inventoryItemId: TodosTable.inventoryItemId,
	completedAt: TodosTable.completedAt,
	position: TodosTable.position,
	createdAt: TodosTable.createdAt,
}

export type TodoSnapshotRow = {
	id: string
	name: string
	completed: boolean
	dueDate: string | null
	priority: 'low' | 'medium' | 'high'
	notes: string | null
	recurrence: Recurrence | null
	loanId: string | null
	budgetId: string | null
	inventoryItemId: string | null
	completedAt: Date | null
	position: number
	createdAt: Date
}

export type TodoUpdate = Partial<{
	name: string
	completed: boolean
	dueDate: string | null
	priority: 'low' | 'medium' | 'high'
	notes: string | null
	recurrence: Recurrence | null
	link: { type: LinkType; id: string } | null
}>

/** True when the loan / budget / item exists and is the user's. */
async function ownsLinkTarget(
	link: { type: LinkType; id: string },
	userId: string,
) {
	const [row] =
		link.type === 'loan'
			? await db
					.select({ id: LoansTable.id })
					.from(LoansTable)
					.where(
						and(eq(LoansTable.id, link.id), eq(LoansTable.clerkUserId, userId)),
					)
			: link.type === 'budget'
				? await db
						.select({ id: BudgetsTable.id })
						.from(BudgetsTable)
						.where(
							and(
								eq(BudgetsTable.id, link.id),
								eq(BudgetsTable.clerkUserId, userId),
							),
						)
				: await db
						.select({ id: InventoryItemsTable.id })
						.from(InventoryItemsTable)
						.where(
							and(
								eq(InventoryItemsTable.id, link.id),
								eq(InventoryItemsTable.clerkUserId, userId),
							),
						)

	return row != null
}

export async function createTodo(data: typeof TodosTable.$inferInsert) {
	const [newTodo] = await db
		.insert(TodosTable)
		.values({ ...data, name: normalizeEntryName(data.name) })
		.returning({ id: TodosTable.id, userId: TodosTable.clerkUserId })

	revalidateTodosCache({ id: newTodo.id, userId: newTodo.userId })

	return newTodo
}

/**
 * Adds several tasks at the top of the manual order, keeping the order they
 * were given in (first name on top).
 */
export async function createTodos(names: string[], userId: string) {
	if (names.length === 0) return 0

	const [{ min }] = await db
		.select({ min: sql<number | null>`min(${TodosTable.position})` })
		.from(TodosTable)
		.where(eq(TodosTable.clerkUserId, userId))
	const top = Number(min ?? 0)

	const inserted = await db
		.insert(TodosTable)
		.values(
			names.map((name, index) => ({
				clerkUserId: userId,
				name: normalizeEntryName(name),
				position: top - names.length + index,
			})),
		)
		.returning({ id: TodosTable.id })

	revalidateTodosCache({ userId })

	return inserted.length
}

/**
 * Updates a task. Completing a repeating task does not finish it: its due date
 * moves to the next occurrence (`rolledTo`) and it stays open. `today` is the
 * user's calendar day (the server cannot know it).
 */
export async function updateTodo(
	data: TodoUpdate,
	{ id, userId, today }: { id: string; userId: string; today?: string },
): Promise<{ ok: false } | { ok: true; rolledTo: string | null }> {
	const { link, completed, ...rest } = data
	const name = rest.name ? normalizeEntryName(rest.name) : undefined

	if (link && !(await ownsLinkTarget(link, userId))) return { ok: false }

	let rolledTo: string | null = null
	let completion: { completed: boolean; completedAt: Date | null } | undefined
	let dueDate = rest.dueDate

	if (completed !== undefined) {
		completion = {
			completed,
			completedAt: completed ? new Date() : null,
		}

		if (completed && today) {
			const [current] = await db
				.select({
					recurrence: TodosTable.recurrence,
					dueDate: TodosTable.dueDate,
				})
				.from(TodosTable)
				.where(and(eq(TodosTable.clerkUserId, userId), eq(TodosTable.id, id)))
			const recurrence = rest.recurrence ?? current?.recurrence
			const due = dueDate ?? current?.dueDate

			if (recurrence && due) {
				rolledTo = nextOccurrence(due, recurrence, today)
				dueDate = rolledTo
				completion = { completed: false, completedAt: null }
			}
		}
	}

	const { rowCount } = await db
		.update(TodosTable)
		.set({
			...rest,
			...(name && { name }),
			...(dueDate !== undefined && { dueDate }),
			// Without a due date a task cannot repeat
			...(dueDate === null && { recurrence: null }),
			...(link !== undefined && {
				loanId: link?.type === 'loan' ? link.id : null,
				budgetId: link?.type === 'budget' ? link.id : null,
				inventoryItemId: link?.type === 'inventory' ? link.id : null,
			}),
			...completion,
		})
		.where(and(eq(TodosTable.clerkUserId, userId), eq(TodosTable.id, id)))

	if (rowCount === 0) return { ok: false }

	revalidateTodosCache({ id, userId })

	return { ok: true, rolledTo }
}

export async function deleteTodo({
	id,
	userId,
}: {
	id: string
	userId: string
}) {
	const { rowCount } = await db
		.delete(TodosTable)
		.where(and(eq(TodosTable.id, id), eq(TodosTable.clerkUserId, userId)))

	const isDeleted = rowCount > 0

	if (isDeleted) {
		revalidateTodosCache({ id, userId })
	}

	return isDeleted
}

/**
 * Marks several tasks done or open. Repeating tasks are not finished when
 * marked done: they move to their next occurrence instead. Returns how many
 * changed and how many of those only moved on.
 */
export async function setTodosCompleted(
	ids: string[],
	completed: boolean,
	userId: string,
	today?: string,
) {
	if (ids.length === 0) return { count: 0, rolled: 0 }

	let rolled: { id: string; dueDate: string }[] = []

	if (completed && today) {
		const repeating = await db
			.select({
				id: TodosTable.id,
				recurrence: TodosTable.recurrence,
				dueDate: TodosTable.dueDate,
			})
			.from(TodosTable)
			.where(
				and(
					eq(TodosTable.clerkUserId, userId),
					inArray(TodosTable.id, ids),
					isNotNull(TodosTable.recurrence),
					isNotNull(TodosTable.dueDate),
				),
			)
		rolled = repeating.map(row => ({
			id: row.id,
			dueDate: nextOccurrence(row.dueDate!, row.recurrence!, today),
		}))
	}

	const rolledIds = new Set(rolled.map(row => row.id))
	const finishIds = ids.filter(id => !rolledIds.has(id))
	let count = 0

	if (rolled.length > 0) {
		const values = sql.join(
			rolled.map(row => sql`(${row.id}::uuid, ${row.dueDate}::date)`),
			sql`, `,
		)
		await db.execute(
			sql`UPDATE ${TodosTable} SET "due_date" = v.due, "completed" = false, "completed_at" = NULL, "updated_at" = now() FROM (VALUES ${values}) AS v(id, due) WHERE ${TodosTable.id} = v.id AND ${TodosTable.clerkUserId} = ${userId}`,
		)
		count += rolled.length
	}

	if (finishIds.length > 0) {
		const { rowCount } = await db
			.update(TodosTable)
			.set({ completed, completedAt: completed ? new Date() : null })
			.where(
				and(
					eq(TodosTable.clerkUserId, userId),
					inArray(TodosTable.id, finishIds),
				),
			)
		count += rowCount
	}

	if (count > 0) revalidateTodosCache({ userId })

	return { count, rolled: rolled.length }
}

/** Deletes several tasks and returns them (so the caller can offer an undo). */
export async function deleteTodos(ids: string[], userId: string) {
	if (ids.length === 0) return []

	const deleted = await db
		.delete(TodosTable)
		.where(and(eq(TodosTable.clerkUserId, userId), inArray(TodosTable.id, ids)))
		.returning(snapshotColumns)

	if (deleted.length > 0) revalidateTodosCache({ userId })

	return deleted
}

/** Deletes every completed task and returns them (undo). */
export async function clearCompletedTodos(userId: string) {
	const deleted = await db
		.delete(TodosTable)
		.where(
			and(eq(TodosTable.clerkUserId, userId), eq(TodosTable.completed, true)),
		)
		.returning(snapshotColumns)

	if (deleted.length > 0) revalidateTodosCache({ userId })

	return deleted
}

/** Puts deleted tasks back with their old id, state and creation time. */
export async function restoreTodos(rows: TodoSnapshotRow[], userId: string) {
	if (rows.length === 0) return 0

	const insert = (values: TodoSnapshotRow[]) =>
		db
			.insert(TodosTable)
			.values(values.map(row => ({ ...row, clerkUserId: userId })))
			.onConflictDoNothing()
			.returning({ id: TodosTable.id })

	let inserted
	try {
		inserted = await insert(rows)
	} catch (error) {
		// A loan / budget / item they pointed at was deleted since: put the
		// tasks back without that link
		if (
			error instanceof Error &&
			error.cause &&
			isPostgresError(error.cause) &&
			error.cause.code === '23503'
		) {
			inserted = await insert(
				rows.map(row => ({
					...row,
					loanId: null,
					budgetId: null,
					inventoryItemId: null,
				})),
			)
		} else {
			throw error
		}
	}

	if (inserted.length > 0) revalidateTodosCache({ userId })

	return inserted.length
}

/** Most tasks a manual reorder rewrites in one go. */
const MAX_REORDER = 2000

/**
 * Moves a task one place up or down in the manual order. The whole order is
 * rewritten as 0..n-1 (one statement), so ties from older rows disappear.
 * Returns false when the task does not exist or cannot move.
 */
export async function moveTodo(
	id: string,
	direction: 'up' | 'down',
	userId: string,
) {
	const rows = await db
		.select({ id: TodosTable.id })
		.from(TodosTable)
		.where(eq(TodosTable.clerkUserId, userId))
		.orderBy(
			asc(TodosTable.position),
			desc(TodosTable.createdAt),
			asc(TodosTable.id),
		)
		.limit(MAX_REORDER + 1)

	if (rows.length > MAX_REORDER) return false

	const ids = rows.map(row => row.id)
	const from = ids.indexOf(id)
	const to = direction === 'up' ? from - 1 : from + 1
	if (from < 0 || to < 0 || to >= ids.length) return false
	;[ids[from], ids[to]] = [ids[to], ids[from]]

	const values = sql.join(
		ids.map((todoId, index) => sql`(${todoId}::uuid, ${index}::int)`),
		sql`, `,
	)
	await db.execute(
		sql`UPDATE ${TodosTable} SET "position" = v.pos FROM (VALUES ${values}) AS v(id, pos) WHERE ${TodosTable.id} = v.id AND ${TodosTable.clerkUserId} = ${userId}`,
	)

	revalidateTodosCache({ userId })

	return true
}

export async function getTodos(
	userId: string,
	{ limit }: { limit?: number } = {},
) {
	'use cache'

	cacheTag(getTodosGlobalTag(), getUserTodosTag(userId))

	const query = db
		.select({
			...getTableColumns(TodosTable),
			loanName: LoansTable.name,
			budgetName: BudgetsTable.name,
			itemName: InventoryItemsTable.name,
		})
		.from(TodosTable)
		.leftJoin(LoansTable, eq(TodosTable.loanId, LoansTable.id))
		.leftJoin(BudgetsTable, eq(TodosTable.budgetId, BudgetsTable.id))
		.leftJoin(
			InventoryItemsTable,
			eq(TodosTable.inventoryItemId, InventoryItemsTable.id),
		)
		.where(eq(TodosTable.clerkUserId, userId))
		.orderBy(asc(TodosTable.createdAt))
	const rows = await (limit == null ? query : query.limit(limit))

	return rows.map(
		({
			loanId,
			budgetId,
			inventoryItemId,
			loanName,
			budgetName,
			itemName,
			...todo
		}) => {
			const link: TodoLink | null =
				loanId && loanName != null
					? { type: 'loan', id: loanId, name: loanName }
					: budgetId && budgetName != null
						? { type: 'budget', id: budgetId, name: budgetName }
						: inventoryItemId && itemName != null
							? { type: 'inventory', id: inventoryItemId, name: itemName }
							: null

			return { ...todo, link }
		},
	)
}
