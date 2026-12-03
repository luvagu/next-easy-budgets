import { db } from '@/drizzle/db'
import { TodosTable } from '@/drizzle/schema/todos'
import { and, eq, inArray } from 'drizzle-orm'
import { cacheTag } from 'next/cache'
import {
	getTodosGlobalTag,
	getUserTodosTag,
	revalidateTodosCache,
} from './cache'
import { normalizeEntryName } from '@/lib/utils'

export async function createTodo(data: typeof TodosTable.$inferInsert) {
	const [newTodo] = await db
		.insert(TodosTable)
		.values({ ...data, name: normalizeEntryName(data.name) })
		.returning({ id: TodosTable.id, userId: TodosTable.clerkUserId })

	revalidateTodosCache({ id: newTodo.id, userId: newTodo.userId })

	return newTodo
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
		.set({ ...data, ...(name && { name }) })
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
		.set({ completed })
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
		.returning({
			id: TodosTable.id,
			name: TodosTable.name,
			completed: TodosTable.completed,
			createdAt: TodosTable.createdAt,
		})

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
		.returning({
			id: TodosTable.id,
			name: TodosTable.name,
			completed: TodosTable.completed,
			createdAt: TodosTable.createdAt,
		})

	if (deleted.length > 0) revalidateTodosCache({ userId })

	return deleted
}

/** Puts deleted tasks back with their old id, state and creation time. */
export async function restoreTodos(
	rows: {
		id: string
		name: string
		completed: boolean
		createdAt: Date
	}[],
	userId: string,
) {
	if (rows.length === 0) return 0

	const inserted = await db
		.insert(TodosTable)
		.values(rows.map(row => ({ ...row, clerkUserId: userId })))
		.onConflictDoNothing()
		.returning({ id: TodosTable.id })

	if (inserted.length > 0) revalidateTodosCache({ userId })

	return inserted.length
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
