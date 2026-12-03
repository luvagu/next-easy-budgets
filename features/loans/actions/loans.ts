'use server'

import {
	getCreateLoanEntrySchema,
	getLoanEntrySchema,
	getEntryItemSchema,
	getEntryItemsSchema,
	getMoveItemsSchema,
} from '@/features/shared/schemas/entries'
import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import {
	createLoan as createLoanDB,
	deleteLoan as deleteLoanDb,
	setLoanArchived as setLoanArchivedDB,
	updateLoan as updateLoanDB,
	createInstallment as createInstallmentDB,
	deleteInstallment as deleteInstallmentDB,
	deleteInstallments as deleteInstallmentsDB,
	updateLoanInstallments as updateLoanInstallmentsDB,
	moveLoanInstallments as moveLoanInstallmentsDB,
} from '@/features/loans/db/loans'
import { getTranslations } from 'next-intl/server'

const LoanEntrySchema = getLoanEntrySchema()
const CreateLoanEntrySchema = getCreateLoanEntrySchema()
const EntryItemSchema = getEntryItemSchema()
const UpdateEntryItemsSchema = getEntryItemsSchema()
const MoveItemsSchema = getMoveItemsSchema({})

export async function createLoan(
	unsafeData: z.infer<typeof LoanEntrySchema>,
): Promise<
	| { error: true; message: string; reason?: string }
	| { error: false; message: string; id: string }
> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = CreateLoanEntrySchema.safeParse(unsafeData)
	const errorMessage = t('error_creating_loan')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	let newLoan

	try {
		newLoan = await createLoanDB({
			...data,
			clerkUserId: userId,
		})
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}

	if (newLoan == null) {
		return { error: true, message: errorMessage }
	}

	return {
		error: false,
		message: t('success_creating_loan'),
		id: newLoan.id,
	}
}

export async function updateLoan(
	id: string,
	unsafeData: z.infer<typeof LoanEntrySchema>,
): Promise<{ error: boolean; message: string; reason?: string } | undefined> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = LoanEntrySchema.safeParse(unsafeData)
	const errorMessage = t('error_updating_loan')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		await updateLoanDB(data, {
			id,
			userId,
		})

		return {
			error: false,
			message: t('success_updating_loan'),
		}
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}
}

export async function deleteLoan(id: string) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_loan')

	if (userId == null) {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await deleteLoanDb({ id, userId })

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_deleting_loan') : errorMessage,
	}
}

export async function archiveLoan(
	id: string,
	isArchived: boolean,
): Promise<{ error: boolean; message: string; reason?: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t(
		isArchived ? 'error_archiving_loan' : 'error_unarchiving_loan',
	)

	if (userId == null || typeof isArchived !== 'boolean') {
		return { error: true, message: errorMessage }
	}

	const result = await setLoanArchivedDB({ id, userId, isArchived })

	if (!result.ok) {
		return {
			error: true,
			message: errorMessage,
			reason:
				result.reason === 'not_paid'
					? t('error_archiving_unpaid_loan')
					: undefined,
		}
	}

	return {
		error: false,
		message: t(
			isArchived ? 'success_archiving_loan' : 'success_unarchiving_loan',
		),
	}
}

export async function createInstallment(
	unsafeData: z.infer<typeof EntryItemSchema>,
	parentId: string,
): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = EntryItemSchema.safeParse(unsafeData)
	const errorMessage = t('error_creating_installment')

	if (!success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		await createInstallmentDB({ ...data, parentId }, { userId })
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}

	return { error: false, message: t('success_creating_installment') }
}

export async function deleteInstallment({
	id,
	parentId,
}: {
	id: string
	parentId?: string
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_installment')

	if (userId == null || parentId == null) {
		return { error: true, message: errorMessage }
	}

	const isSuccess = await deleteInstallmentDB({
		id,
		parentId,
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_deleting_installment') : errorMessage,
	}
}

export async function deleteInstallments({
	ids,
	parentId,
}: {
	ids: string[]
	parentId: string
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_deleting_installment')

	if (userId == null || ids.length === 0) {
		return { error: true, message: errorMessage }
	}

	const count = await deleteInstallmentsDB({ ids, parentId, userId })

	return {
		error: count === 0,
		message:
			count > 0 ? t('success_deleting_installments', { count }) : errorMessage,
	}
}

export async function updateLoanInstallments(
	parentId: string,
	unsafeData: z.infer<typeof UpdateEntryItemsSchema>,
) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = UpdateEntryItemsSchema.safeParse(unsafeData)
	const errorMessage = t('error_saving_loan_installments')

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

	const installments = data.items.map(installment => ({
		...installment,
		parentId,
	}))

	const isSuccess = await updateLoanInstallmentsDB(installments, {
		parentId,
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_saving_loan_installments') : errorMessage,
	}
}

export async function moveLoanInstallments({
	oldParentId,
	unsafeData,
}: {
	oldParentId: string
	unsafeData: z.infer<typeof MoveItemsSchema>
}) {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = MoveItemsSchema.safeParse(unsafeData)

	const errorMessage = t('error_moving_installments')

	if (!success || userId == null || oldParentId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	const isSuccess = await moveLoanInstallmentsDB({
		oldParentId,
		newParentId: data.newParentId,
		installments: data.items.map(item => ({ id: item })),
		userId,
	})

	return {
		error: !isSuccess,
		message: isSuccess ? t('success_moving_installments') : errorMessage,
	}
}
