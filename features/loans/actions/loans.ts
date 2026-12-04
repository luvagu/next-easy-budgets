'use server'

import {
	getCreateLoanEntrySchema,
	getLoanEntrySchema,
	getEntryItemSchema,
	getEntryItemsSchema,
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
	setInstallmentPaid as setInstallmentPaidDB,
	type ScheduledInstallment,
} from '@/features/loans/db/loans'
import { getTranslations } from 'next-intl/server'
import { addDaysToToday } from '@/lib/dates'

const LoanEntrySchema = getLoanEntrySchema()
const CreateLoanEntrySchema = getCreateLoanEntrySchema()
const EntryItemSchema = getEntryItemSchema('Required', { nameOptional: true })
const UpdateEntryItemsSchema = getEntryItemsSchema()

/**
 * A paid-on date cannot be in the future. The browser's "today" can be a day
 * ahead of the server's, so one day of slack is allowed.
 */
const isNotFutureDate = (value: string) => value <= addDaysToToday(1)

/** The rows of an imported amortization table. */
const ScheduledRowsSchema = z
	.array(
		z.object({
			dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
			amount: z.number().positive(),
			isPaid: z.boolean(),
		}),
	)
	.max(600)

/** Named after their order in the table: "Installment 1", "Installment 2"... */
function nameScheduledRows(
	rows: z.infer<typeof ScheduledRowsSchema>,
	baseName: string,
): ScheduledInstallment[] {
	return [...rows]
		.sort((a, b) =>
			a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0,
		)
		.map((row, index) => ({ ...row, name: `${baseName} ${index + 1}` }))
}

export async function createLoan(
	unsafeData: z.infer<typeof LoanEntrySchema>,
	unsafeScheduled?: z.infer<typeof ScheduledRowsSchema>,
): Promise<
	| { error: true; message: string; reason?: string }
	| { error: false; message: string; id: string }
> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = CreateLoanEntrySchema.safeParse(unsafeData)
	const scheduled = ScheduledRowsSchema.safeParse(unsafeScheduled ?? [])
	const errorMessage = t('error_creating_loan')

	if (!success || !scheduled.success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	let newLoan

	try {
		newLoan = await createLoanDB(
			{
				...data,
				clerkUserId: userId,
			},
			nameScheduledRows(scheduled.data, t('default_installment_name')),
		)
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
	unsafeScheduled?: z.infer<typeof ScheduledRowsSchema>,
): Promise<{ error: boolean; message: string; reason?: string } | undefined> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const { success, data } = LoanEntrySchema.safeParse(unsafeData)
	const scheduled = ScheduledRowsSchema.safeParse(unsafeScheduled ?? [])
	const errorMessage = t('error_updating_loan')

	if (!success || !scheduled.success || userId == null) {
		return {
			error: true,
			message: errorMessage,
		}
	}

	try {
		await updateLoanDB(
			data,
			{
				id,
				userId,
			},
			nameScheduledRows(scheduled.data, t('default_installment_name')),
		)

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
		await createInstallmentDB(
			{
				...data,
				name: data.name || t('default_installment_name'),
				parentId,
			},
			{ userId },
		)
	} catch {
		return {
			error: true,
			message: errorMessage,
		}
	}

	return { error: false, message: t('success_creating_installment') }
}

/**
 * Marks a scheduled installment as paid (optionally correcting the amount that
 * was really paid and the name) or puts it back to scheduled.
 */
export async function setInstallmentPaid({
	id,
	parentId,
	isPaid,
	paidOn,
	amount,
	name,
}: {
	id: string
	parentId: string
	isPaid: boolean
	/** `YYYY-MM-DD`: the day it was paid (default today). */
	paidOn?: string
	amount?: number
	name?: string
}): Promise<{ error: boolean; message: string }> {
	const { userId } = await auth()
	const t = await getTranslations('server_messages')

	const errorMessage = t('error_updating_installment')
	const input = z
		.object({
			isPaid: z.boolean(),
			paidOn: z
				.string()
				.regex(/^\d{4}-\d{2}-\d{2}$/)
				.refine(isNotFutureDate)
				.optional(),
			amount: z.number().positive().optional(),
			name: z.string().trim().min(3).optional(),
		})
		.safeParse({ isPaid, paidOn, amount, name: name || undefined })

	if (userId == null || !input.success) {
		return { error: true, message: errorMessage }
	}

	try {
		const isSuccess = await setInstallmentPaidDB({
			id,
			parentId,
			userId,
			...input.data,
		})

		return {
			error: !isSuccess,
			message: isSuccess
				? t(
						isPaid
							? 'success_marking_installment_paid'
							: 'success_marking_installment_scheduled',
					)
				: errorMessage,
		}
	} catch {
		return { error: true, message: errorMessage }
	}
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
		data.items.length === 0 ||
		data.items.some(
			item => item.paidOn != null && !isNotFutureDate(item.paidOn),
		)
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
