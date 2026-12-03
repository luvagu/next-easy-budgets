'use server'

import { getAddTodoSchema } from '@/features/shared/schemas/entries'
import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { getTranslations } from 'next-intl/server'
import {
	createTodo as createTodoDB,
	updateTodo as updateTodoDB,
	deleteTodo as deleteTodoDB,
	setTodosCompleted as setTodosCompletedDB,
	deleteTodos as deleteTodosDB,
	clearCompletedTodos as clearCompletedTodosDB,
	restoreTodos as restoreTodosDB,
} from '@/features/todos/db/todos'
import { isPostgresError } from '@/lib/utils'

const AddTodoSchema = getAddTodoSchema()
const PartialAddTodoSchema = AddTodoSchema.partial()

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

export async function updateTodo(
	id: string,
	unsafeData: z.infer<typeof PartialAddTodoSchema>,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = PartialAddTodoSchema.safeParse(unsafeData)
	const errorMessage = t('error_updating_todo')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	const isSuccess = await updateTodoDB(data, {
		id,
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_updating_todo') : errorMessage,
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

export type TodoSnapshot = {
	id: string
	name: string
	completed: boolean
	createdAt: Date
}

const IdsSchema = z.array(z.string().min(1)).min(1).max(200)

const RestoreSchema = z
	.array(
		z.object({
			id: z.string().min(1),
			name: z.string().trim().min(3),
			completed: z.boolean(),
			createdAt: z.coerce.date(),
		}),
	)
	.min(1)
	.max(500)

/** Marks several tasks done or open. */
export async function setTodosCompleted(
	ids: string[],
	completed: boolean,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')
	const errorMessage = t('error_updating_todo')
	const parsed = IdsSchema.safeParse(ids)

	if (!parsed.success || userId == null) {
		return { error: true, message: errorMessage }
	}

	const count = await setTodosCompletedDB(parsed.data, completed, userId)

	return {
		error: count === 0,
		message: count > 0 ? t('success_updating_todo') : errorMessage,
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
