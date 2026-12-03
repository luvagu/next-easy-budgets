import { db } from '@/drizzle/db'
import { InstallmentsTable, LoansTable } from '@/drizzle/schema'
import { and, eq, inArray, sql, sum } from 'drizzle-orm'
import {
	getLoanIdTag,
	getLoanInstallmentsTag,
	getLoansGlobalTag,
	getUserLoansTag,
	revalidateInstallmentsCache,
	revalidateLoansCache,
} from './cache'
import { cacheTag } from 'next/cache'
import { BatchItem } from 'drizzle-orm/batch'
import { INVOICE_NUM_PREFIX } from '@/features/inventory/constants/constants'
import { isLoanPaid, normalizeEntryName, PAID_TOLERANCE } from '@/lib/utils'
import { initialDueDate, nextDueDate, type LoanSchedule } from '@/lib/dates'

export async function createLoan(data: typeof LoansTable.$inferInsert) {
	let name = data.name
	name = name.startsWith(INVOICE_NUM_PREFIX) // means it belongs to inventory sales
		? name
		: normalizeEntryName(name)

	const schedule: LoanSchedule = {
		scheduleType: data.scheduleType ?? 'none',
		scheduleValue:
			data.scheduleType === 'none' ? null : (data.scheduleValue ?? null),
	}

	// `dueDate` is the next installment due: worked out from the schedule (for
	// a loan without one it is the pay off date).
	const dueDate =
		schedule.scheduleType === 'none'
			? (data.settlementDate ?? data.dueDate ?? null)
			: initialDueDate(schedule, {
					firstDue: data.dueDate,
					settlementDate: data.settlementDate,
				})

	const [newLoan] = await db
		.insert(LoansTable)
		.values({ ...data, ...schedule, dueDate, name, dueAmount: data.totalDebt })
		.returning({ id: LoansTable.id, userId: LoansTable.clerkUserId })

	revalidateLoansCache(newLoan)

	return newLoan
}

export async function updateLoan(
	data: Partial<typeof LoansTable.$inferInsert>,
	{ id, userId }: { id: string; userId: string },
) {
	let name = data.name

	if (name) {
		name = name.startsWith(INVOICE_NUM_PREFIX) // means it belongs to inventory sales
			? name
			: normalizeEntryName(name)
	}

	const scheduleChanges = await getScheduleChanges(data, { id, userId })

	const { rowCount } = await db
		.update(LoansTable)
		.set({ ...data, ...scheduleChanges, ...(name && { name }) })
		.where(and(eq(LoansTable.clerkUserId, userId), eq(LoansTable.id, id)))

	const isSuccess = rowCount > 0

	if (isSuccess) {
		await recalculateLoanTotals({
			parentId: id,
			userId,
		})
	}

	return isSuccess
}

/**
 * Schedule columns to save with an edit. The due date only moves when the
 * schedule (or the first date of an "every N days" one) was changed: saving
 * other fields never resets the date an installment advanced.
 */
async function getScheduleChanges(
	data: Partial<typeof LoansTable.$inferInsert>,
	{ id, userId }: { id: string; userId: string },
) {
	if (data.scheduleType === undefined) return {}

	const current = await db.query.LoansTable.findFirst({
		columns: {
			dueDate: true,
			settlementDate: true,
			scheduleType: true,
			scheduleValue: true,
			totalDebt: true,
			installmensTotal: true,
		},
		where: and(eq(LoansTable.clerkUserId, userId), eq(LoansTable.id, id)),
	})

	if (current == null) return {}

	const schedule: LoanSchedule = {
		scheduleType: data.scheduleType,
		scheduleValue:
			data.scheduleType === 'none' ? null : (data.scheduleValue ?? null),
	}
	const settlementDate =
		data.settlementDate === undefined
			? current.settlementDate
			: data.settlementDate

	if (schedule.scheduleType === 'none') {
		return { ...schedule, dueDate: settlementDate }
	}

	const isPaid = isLoanPaid({
		installmensTotal: current.installmensTotal,
		totalDebt: data.totalDebt ?? current.totalDebt,
	})
	const isRescheduled =
		current.scheduleType !== schedule.scheduleType ||
		current.scheduleValue !== schedule.scheduleValue ||
		(schedule.scheduleType === 'interval' &&
			data.dueDate != null &&
			data.dueDate !== current.dueDate)

	let dueDate = current.dueDate

	if (isPaid) {
		dueDate = null
	} else if (isRescheduled || dueDate == null) {
		dueDate = initialDueDate(schedule, {
			firstDue: data.dueDate,
			settlementDate,
		})
	} else if (settlementDate != null && dueDate > settlementDate) {
		dueDate = settlementDate
	}

	return { ...schedule, dueDate }
}

export async function deleteLoan({
	id,
	userId,
}: {
	id: string
	userId: string
}) {
	const { rowCount } = await db
		.delete(LoansTable)
		.where(and(eq(LoansTable.id, id), eq(LoansTable.clerkUserId, userId)))

	const isDeleted = rowCount > 0

	if (isDeleted) {
		revalidateLoansCache({
			id,
			userId,
		})
	}

	return isDeleted
}

/**
 * Archive or unarchive a loan. Only fully paid loans can be archived (enforced
 * here, not just in the UI). `updatedAt` is kept as-is so archiving does not
 * reorder the dashboard cards.
 */
export async function setLoanArchived({
	id,
	userId,
	isArchived,
}: {
	id: string
	userId: string
	isArchived: boolean
}): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'not_paid' }> {
	const isFullyPaid = sql`${LoansTable.installmensTotal} >= ${LoansTable.totalDebt} - ${PAID_TOLERANCE} and ${LoansTable.totalDebt} > 0`

	const { rowCount } = await db
		.update(LoansTable)
		.set({ isArchived, updatedAt: LoansTable.updatedAt })
		.where(
			and(
				eq(LoansTable.id, id),
				eq(LoansTable.clerkUserId, userId),
				...(isArchived ? [isFullyPaid] : []),
			),
		)

	if (rowCount > 0) {
		revalidateLoansCache({ id, userId })
		return { ok: true }
	}

	if (isArchived) {
		const [loan] = await db
			.select({ id: LoansTable.id })
			.from(LoansTable)
			.where(and(eq(LoansTable.id, id), eq(LoansTable.clerkUserId, userId)))

		if (loan != null) return { ok: false, reason: 'not_paid' }
	}

	return { ok: false, reason: 'not_found' }
}

export async function getLoan({ id, userId }: { id: string; userId: string }) {
	'use cache'

	cacheTag(getLoanIdTag(id), getLoanInstallmentsTag(id))

	return await db.query.LoansTable.findFirst({
		columns: {
			id: true,
			name: true,
			bgColor: true,
			totalDebt: true,
			installmensTotal: true,
			dueAmount: true,
			dueDate: true,
			settlementDate: true,
			scheduleType: true,
			scheduleValue: true,
			isAgainst: true,
			isArchived: true,
		},
		where: ({ clerkUserId, id: loanId }, { and, eq }) =>
			and(eq(clerkUserId, userId), eq(loanId, id)),
		with: {
			loanInstallments: {
				columns: {
					id: true,
					parentId: true,
					name: true,
					amount: true,
					createdAt: true,
				},
				where: ({ parentId }, { eq }) => eq(parentId, id),
				orderBy: ({ createdAt }, { desc }) => desc(createdAt),
			},
		},
	})
}

export async function getLoans(
	userId: string,
	{ limit }: { limit?: number } = {},
) {
	'use cache'

	cacheTag(getLoansGlobalTag(), getUserLoansTag(userId))

	return await db.query.LoansTable.findMany({
		where: ({ clerkUserId }, { eq }) => eq(clerkUserId, userId),
		orderBy: ({ updatedAt }, { desc }) => desc(updatedAt),
		limit,
	})
}

export async function createInstallment(
	data: typeof InstallmentsTable.$inferInsert,
	{ userId }: { userId: string },
) {
	const loan = await getLoan({ id: data.parentId, userId })

	if (loan == null) return null

	const [newInstallment] = await db
		.insert(InstallmentsTable)
		.values({ ...data, name: normalizeEntryName(data.name) })
		.returning({
			id: InstallmentsTable.id,
			parentId: InstallmentsTable.parentId,
		})

	if (newInstallment != null) {
		revalidateInstallmentsCache({
			id: newInstallment.id,
			parentId: newInstallment.parentId,
		})

		await recalculateLoanTotals({
			parentId: newInstallment.parentId,
			userId,
			installmenId: newInstallment.id,
			advanceDueDate: true,
		})
	}
}

export async function deleteInstallment({
	id,
	parentId,
	userId,
}: {
	id: string
	parentId: string
	userId: string
}) {
	const loan = await getLoan({ id: parentId, userId })

	if (loan == null) return false

	const { rowCount } = await db
		.delete(InstallmentsTable)
		.where(
			and(
				eq(InstallmentsTable.id, id),
				eq(InstallmentsTable.parentId, parentId),
			),
		)

	const isDeleted = rowCount > 0

	if (isDeleted) {
		revalidateInstallmentsCache({ id, parentId })

		await recalculateLoanTotals({
			parentId,
			userId,
		})
	}

	return isDeleted
}

export async function deleteInstallments({
	ids,
	parentId,
	userId,
}: {
	ids: string[]
	parentId: string
	userId: string
}) {
	if (ids.length === 0) return 0

	const loan = await getLoan({ id: parentId, userId })

	if (loan == null) return 0

	const { rowCount } = await db
		.delete(InstallmentsTable)
		.where(
			and(
				inArray(InstallmentsTable.id, ids),
				eq(InstallmentsTable.parentId, parentId),
			),
		)

	if (rowCount > 0) {
		ids.forEach(id => revalidateInstallmentsCache({ id, parentId }))

		// one recalculation for the whole batch
		await recalculateLoanTotals({ parentId, userId })
	}

	return rowCount
}

export async function updateLoanInstallments(
	installments: (typeof InstallmentsTable.$inferInsert)[],
	{ parentId, userId }: { parentId: string; userId: string },
) {
	const loan = await getLoan({ id: parentId, userId })

	if (loan == null) return false

	const statements: BatchItem<'pg'>[] = []

	if (installments.length > 0) {
		installments.forEach(installment => {
			if (installment.id != null) {
				let name = installment.name

				if (name) {
					name = normalizeEntryName(name)
				}

				statements.push(
					db
						.update(InstallmentsTable)
						.set({ ...installment, ...(name && { name }) })
						.where(
							and(
								eq(InstallmentsTable.id, installment.id),
								eq(InstallmentsTable.parentId, parentId),
							),
						),
				)
			}
		})
	}

	if (statements.length > 0) {
		const rowCount = await db.batch(statements as [BatchItem<'pg'>])
		const isSuccess = rowCount.length > 0

		if (isSuccess) {
			installments.forEach(installment => {
				revalidateInstallmentsCache({
					id: installment.id!,
					parentId,
				})
			})

			await recalculateLoanTotals({
				parentId,
				userId,
			})
		}

		return isSuccess
	}

	return false
}

export async function recalculateLoanTotals({
	parentId,
	userId,
	installmenId,
	advanceDueDate = false,
}: {
	parentId: string
	userId: string
	installmenId?: string
	/** An installment was just added: move the next due date along. */
	advanceDueDate?: boolean
}) {
	try {
		// 1. Recalculate installmentsTotal for the parent loan
		const [{ total }] = await db
			.select({ total: sum(InstallmentsTable.amount) })
			.from(InstallmentsTable)
			.where(and(eq(InstallmentsTable.parentId, parentId)))

		const installmensTotal = Math.round((Number(total) || 0) * 100) / 100

		// 2. Get the loan's totalDebt and schedule
		const [loan] = await db
			.select({
				totalDebt: LoansTable.totalDebt,
				dueDate: LoansTable.dueDate,
				settlementDate: LoansTable.settlementDate,
				scheduleType: LoansTable.scheduleType,
				scheduleValue: LoansTable.scheduleValue,
			})
			.from(LoansTable)
			.where(
				and(eq(LoansTable.clerkUserId, userId), eq(LoansTable.id, parentId)),
			)

		const dueAmount =
			Math.round(((loan?.totalDebt ?? 0) - installmensTotal) * 100) / 100

		// A loan that is no longer fully paid cannot stay archived: return it to
		// the active board so its balance counts in the dashboard totals again.
		const isStillPaid = isLoanPaid({
			installmensTotal,
			totalDebt: loan?.totalDebt,
		})

		// The next installment due: cleared once the loan is paid off, moved to the
		// next date of a recurring schedule when an installment was added, and
		// restored when a paid loan is no longer paid (an installment was removed).
		const schedule: LoanSchedule = {
			scheduleType: loan?.scheduleType ?? 'none',
			scheduleValue: loan?.scheduleValue ?? null,
		}
		const isRecurring = schedule.scheduleType !== 'none'
		let dueDate: string | null | undefined

		if (isRecurring && isStillPaid) {
			dueDate = null
		} else if (isRecurring && advanceDueDate) {
			dueDate = nextDueDate(schedule, loan?.dueDate ?? null, {
				settlementDate: loan?.settlementDate,
			})
		} else if (isRecurring && loan?.dueDate == null) {
			dueDate = initialDueDate(schedule, {
				settlementDate: loan?.settlementDate,
			})
		}

		// 3. Update the loan
		await db
			.update(LoansTable)
			.set({
				installmensTotal,
				dueAmount,
				...(!isStillPaid && { isArchived: false }),
				...(dueDate !== undefined && { dueDate }),
			})
			.where(
				and(eq(LoansTable.clerkUserId, userId), eq(LoansTable.id, parentId)),
			)

		// 4. Revalidate cache
		revalidateLoansCache({ id: parentId, userId })
	} catch {
		if (installmenId != null) {
			const { rowCount } = await db
				.delete(InstallmentsTable)
				.where(eq(InstallmentsTable.id, installmenId))

			if (rowCount > 0) {
				revalidateInstallmentsCache({
					id: installmenId,
					parentId,
				})
			}
		}
	}
}
