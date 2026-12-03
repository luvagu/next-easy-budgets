'use server'

import {
	getBudgetEntrySchema,
	getEntryItemSchema,
	getEntryItemsSchema,
	getMoveItemsSchema,
} from '@/features/shared/schemas/entries'
import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import {
	createBudget as createBudgetDB,
	deleteBudget as deleteBudgetDB,
	setBudgetArchived as setBudgetArchivedDB,
	updateBudget as updateBudgetDB,
	createExpense as createExpenseDB,
	deleteExpense as deleteExpenseDB,
	deleteExpenses as deleteExpensesDB,
	updateBudgetExpenses as updateBudgetExpensesDB,
	moveBudgetExpenses as moveBudgetExpensesDB,
} from '@/features/budgets/db/budgets'
import { getTranslations } from 'next-intl/server'

const BudgetEntrySchema = getBudgetEntrySchema()
const EntryItemSchema = getEntryItemSchema()
const UpdateEntryItemsSchema = getEntryItemsSchema()
const MoveItemsSchema = getMoveItemsSchema({})

export async function createBudget(
	unsafeData: z.infer<typeof BudgetEntrySchema>,
): Promise<
	| { error: true; message: string; reason?: string }
	| { error: false; message: string; id: string }
> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = BudgetEntrySchema.safeParse(unsafeData)
	const errorMessage = t('error_creating_budget')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	let newBudget

	try {
		newBudget = await createBudgetDB({
			...data,
			clerkUserId: userId,
		})
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}

	if (newBudget == null) {
		return { error: true, message: errorMessage }
	}

	return {
		error: false,
		message: t('success_creating_budget'),
		id: newBudget.id,
	}
}

export async function updateBudget(
	id: string,
	unsafeData: z.infer<typeof BudgetEntrySchema>,
): Promise<{ error: boolean; message: string; reason?: string } | undefined> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = BudgetEntrySchema.safeParse(unsafeData)
	const errorMessage = t('error_updating_budget')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		await updateBudgetDB(data, {
			id,
			userId,
		})

		return {
			error: false,
			message: t('success_updating_budget'),
		}
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}
}

export async function deleteBudget(id: string) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_budget')

	if (userId == null) {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await deleteBudgetDB({ id, userId })

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_deleting_budget') : errorMessage,
	}
}

export async function archiveBudget(
	id: string,
	isArchived: boolean,
): Promise<{ error: boolean; message: string; reason?: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t(
		isArchived ? 'error_archiving_budget' : 'error_unarchiving_budget',
	)

	if (userId == null || typeof isArchived !== 'boolean') {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await setBudgetArchivedDB({ id, userId, isArchived })

	return {
		error: !isSuccess,
		message: isSuccess
			? t(
					isArchived
						? 'success_archiving_budget'
						: 'success_unarchiving_budget',
				)
			: errorMessage,
	}
}

export async function createExpense(
	unsafeData: z.infer<typeof EntryItemSchema>,
	parentId: string,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = EntryItemSchema.safeParse(unsafeData)
	const errorMessage = t('error_creating_expense')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		await createExpenseDB({ ...data, parentId }, { userId })
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}

	return { error: false, message: t('success_creating_expense') }
}

export async function deleteExpense({
	id,
	parentId,
}: {
	id: string
	parentId?: string
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_expense')

	if (userId == null || parentId == null) {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await deleteExpenseDB({
		id,
		parentId,
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_deleting_expense') : errorMessage,
	}
}

export async function deleteExpenses({
	ids,
	parentId,
}: {
	ids: string[]
	parentId: string
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_expense')

	if (userId == null || ids.length === 0) {
		return { error: true, message: errorMessage }
	}

	const count = await deleteExpensesDB({ ids, parentId, userId })

	return {
		error: count === 0,
		message:
			count > 0 ? t('success_deleting_expenses', { count }) : errorMessage,
	}
}

export async function updateBudgetExpenses(
	parentId: string,
	unsafeData: z.infer<typeof UpdateEntryItemsSchema>,
) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = UpdateEntryItemsSchema.safeParse(unsafeData)
	const errorMessage = t('error_saving_budget_expenses')

	if (
		!success ||
		userId == null ||
		data.items == null ||
		data.items.length === 0
	) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	const expenses = data.items.map(expense => ({ ...expense, parentId }))

	const isSuccess = await updateBudgetExpensesDB(expenses, { parentId, userId })

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_saving_budget_expenses') : errorMessage,
	}
}

export async function moveBudgetExpenses({
	oldParentId,
	unsafeData,
}: {
	oldParentId: string
	unsafeData: z.infer<typeof MoveItemsSchema>
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = MoveItemsSchema.safeParse(unsafeData)

	const errorMessage = t('error_moving_expenses')

	if (!success || userId == null || oldParentId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	const isSuccess = await moveBudgetExpensesDB({
		oldParentId,
		newParentId: data.newParentId,
		expenses: data.items.map(item => ({ id: item })),
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_moving_expenses') : errorMessage,
	}
}
