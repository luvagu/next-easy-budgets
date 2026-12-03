'use server'

import { getAddTodoSchema } from '@/features/shared/schemas/entries'
import {
	PartialTodoDetailsSchema,
	TODO_PRIORITIES,
} from '@/features/todos/schemas/todos'
import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { getTranslations } from 'next-intl/server'
import {
	createTodo as createTodoDB,
	createTodos as createTodosDB,
	updateTodo as updateTodoDB,
	deleteTodo as deleteTodoDB,
	setTodosCompleted as setTodosCompletedDB,
	deleteTodos as deleteTodosDB,
	clearCompletedTodos as clearCompletedTodosDB,
	restoreTodos as restoreTodosDB,
	moveTodo as moveTodoDB,
	type TodoSnapshotRow,
} from '@/features/todos/db/todos'
import { isPostgresError } from '@/lib/utils'
import { isPlausibleToday, RECURRENCES } from '@/features/todos/lib/recurrence'
import {
	MAX_PASTED_TASKS,
	MAX_TASK_NAME,
	MIN_TASK_NAME,
} from '@/features/todos/lib/paste'

const AddTodoSchema = getAddTodoSchema()

export async function createTodo(
	unsafeData: z.infer<typeof AddTodoSchema>,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = AddTodoSchema.safeParse(unsafeData)
	const errorMessage = t('error_creating_todo')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		const isSuccess = await createTodoDB({
			...data,
			clerkUserId: userId,
		})

		return {
			error: !isSuccess,
			message: isSuccess ? t('success_saving_todo') : errorMessage,
		}
	} catch (error) {
		let message = t('error_unexpected')

		if (error instanceof Error && error.cause && isPostgresError(error.cause)) {
			// Unique violation error code
			if (error.cause.code === '23505') {
				message = t('error_todo_not_unique', { name: data.name })
			} else {
				// eslint-disable-next-line no-console
				console.error(
					'Neon Database Error:',
					error.message,
					'Code:',
					error.cause.code,
				)
			}
		}

		return {
			error: true,
			message,
		}
	}
}

const NamesSchema = z
	.array(z.string().trim().min(MIN_TASK_NAME).max(MAX_TASK_NAME))
	.min(1)
	.max(MAX_PASTED_TASKS)

/** Adds several tasks at once (a pasted list). */
export async function createTodos(
	names: string[],
): Promise<{ error: boolean; message: string; count: number }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_creating_todo')
	const parsed = NamesSchema.safeParse(names)

	if (!parsed.success || userId == null) {
		return { error: true, message: errorMessage, count: 0 }
	}

	const count = await createTodosDB(parsed.data, userId)

	return {
		error: count === 0,
		message: count > 0 ? t('success_saving_todos', { count }) : errorMessage,
		count,
	}
}

export async function updateTodo(
	id: string,
	unsafeData: z.infer<typeof PartialTodoDetailsSchema>,
	/** The user's calendar day (`YYYY-MM-DD`): needed to complete a repeating task. */
	today?: string,
): Promise<{ error: boolean; message: string; rolledTo: string | null }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = PartialTodoDetailsSchema.safeParse(unsafeData)
	const errorMessage = t('error_updating_todo')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
			rolledTo: null,
		}
	}

	const result = await updateTodoDB(data, {
		id,
		userId,
		today: today && isPlausibleToday(today) ? today : undefined,
	})

	return {
		error: !result.ok,
		message: result.ok ? t('success_updating_todo') : errorMessage,
		rolledTo: result.ok ? result.rolledTo : null,
	}
}

export async function deleteTodo(
	id: string,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_todo')

	if (userId == null) {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await deleteTodoDB({ id, userId })

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_deleting_todo') : errorMessage,
	}
}

export type TodoSnapshot = TodoSnapshotRow

const IdsSchema = z.array(z.string().min(1)).min(1).max(200)

const RestoreSchema = z
	.array(
		z.object({
			id: z.string().min(1),
			name: z.string().trim().min(3),
			completed: z.boolean(),
			dueDate: z
				.string()
				.regex(/^\d{4}-\d{2}-\d{2}$/)
				.nullable(),
			priority: z.enum(TODO_PRIORITIES),
			notes: z.string().max(2000).nullable(),
			recurrence: z.enum(RECURRENCES).nullable(),
			loanId: z.string().uuid().nullable(),
			budgetId: z.string().uuid().nullable(),
			inventoryItemId: z.string().uuid().nullable(),
			completedAt: z.coerce.date().nullable(),
			position: z.number().int(),
			createdAt: z.coerce.date(),
		}),
	)
	.min(1)
	.max(500)

/** Marks several tasks done or open. */
export async function setTodosCompleted(
	ids: string[],
	completed: boolean,
	today?: string,
): Promise<{ error: boolean; message: string; rolled: number }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_updating_todo')
	const parsed = IdsSchema.safeParse(ids)

	if (!parsed.success || userId == null) {
		return { error: true, message: errorMessage, rolled: 0 }
	}

	const { count, rolled } = await setTodosCompletedDB(
		parsed.data,
		completed,
		userId,
		today && isPlausibleToday(today) ? today : undefined,
	)

	return {
		error: count === 0,
		message: count > 0 ? t('success_updating_todo') : errorMessage,
		rolled,
	}
}

/** Deletes several tasks; returns them so the client can offer an undo. */
export async function deleteTodos(ids: string[]): Promise<{
	error: boolean
	message: string
	deleted: TodoSnapshot[]
}> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_deleting_todo')
	const parsed = IdsSchema.safeParse(ids)

	if (!parsed.success || userId == null) {
		return { error: true, message: errorMessage, deleted: [] }
	}

	const deleted = await deleteTodosDB(parsed.data, userId)

	return {
		error: deleted.length === 0,
		message: deleted.length > 0 ? t('success_deleting_todo') : errorMessage,
		deleted,
	}
}

/** Deletes every completed task; returns them for the undo. */
export async function clearCompletedTodos(): Promise<{
	error: boolean
	message: string
	deleted: TodoSnapshot[]
}> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	if (userId == null) {
		return { error: true, message: t('error_deleting_todo'), deleted: [] }
	}

	const deleted = await clearCompletedTodosDB(userId)

	return { error: false, message: t('success_deleting_todo'), deleted }
}

/** Undo: puts deleted tasks back (same id, state and order). */
export async function restoreTodos(
	rows: TodoSnapshot[],
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_creating_todo')
	const parsed = RestoreSchema.safeParse(rows)

	if (!parsed.success || userId == null) {
		return { error: true, message: errorMessage }
	}

	const count = await restoreTodosDB(parsed.data, userId)

	return {
		error: count === 0,
		message: count > 0 ? t('success_saving_todo') : errorMessage,
	}
}

/** Moves a task one place up or down in the manual order. */
export async function moveTodo(
	id: string,
	direction: 'up' | 'down',
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_updating_todo')

	if (
		userId == null ||
		(direction !== 'up' && direction !== 'down') ||
		typeof id !== 'string'
	) {
		return { error: true, message: errorMessage }
	}

	const moved = await moveTodoDB(id, direction, userId)

	return {
		error: !moved,
		message: moved ? t('success_updating_todo') : errorMessage,
	}
}
