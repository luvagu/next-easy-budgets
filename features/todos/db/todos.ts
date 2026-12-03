import { db } from '@/drizzle/db'
import { TodosTable } from '@/drizzle/schema/todos'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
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
	completedAt: Date | null
	position: number
	createdAt: Date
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

export async function updateTodo(
	data: Partial<typeof TodosTable.$inferInsert>,
	{ id, userId }: { id: string; userId: string },
) {
	let name = data.name

	if (name) {
		name = normalizeEntryName(name)
	}

	const { rowCount } = await db
		.update(TodosTable)
		.set({
			...data,
			...(name && { name }),
			// Remember when a task was finished (cleared when it is reopened)
			...(data.completed !== undefined && {
				completedAt: data.completed ? new Date() : null,
			}),
		})
		.where(and(eq(TodosTable.clerkUserId, userId), eq(TodosTable.id, id)))

	const isSuccess = rowCount > 0

	if (isSuccess) {
		revalidateTodosCache({ id, userId })
	}

	return isSuccess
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

/** Marks several tasks done or open. Returns how many changed. */
export async function setTodosCompleted(
	ids: string[],
	completed: boolean,
	userId: string,
) {
	if (ids.length === 0) return 0

	const { rowCount } = await db
		.update(TodosTable)
		.set({ completed, completedAt: completed ? new Date() : null })
		.where(and(eq(TodosTable.clerkUserId, userId), inArray(TodosTable.id, ids)))

	if (rowCount > 0) revalidateTodosCache({ userId })

	return rowCount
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

	const inserted = await db
		.insert(TodosTable)
		.values(rows.map(row => ({ ...row, clerkUserId: userId })))
		.onConflictDoNothing()
		.returning({ id: TodosTable.id })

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

	return await db.query.TodosTable.findMany({
		where: ({ clerkUserId }, { eq }) => eq(clerkUserId, userId),
		orderBy: ({ createdAt }, { asc }) => asc(createdAt),
		limit,
	})
}
