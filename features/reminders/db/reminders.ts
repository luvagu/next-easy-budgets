import { and, eq, ne } from 'drizzle-orm'
import { cacheTag } from 'next/dist/server/use-cache/cache-tag'
import { db } from '@/drizzle/db'
import { LoansTable, SalesInvoicesTable } from '@/drizzle/schema'
import { getLoans } from '@/features/loans/db/loans'
import { getLoansGlobalTag, getUserLoansTag } from '@/features/loans/db/cache'
import { getTodos } from '@/features/todos/db/todos'
import {
	getInvoicesGlobalTag,
	getUserInvoicesTag,
} from '@/features/inventory/db/cache'
import { INVOICE_NUM_PREFIX } from '@/features/inventory/constants/constants'
import { getLoanAttentionDate } from '@/lib/entryStatus'
import { isLoanPaid } from '@/lib/utils'
import type { ReminderItem, ReminderSources } from '../types'

/** Credit sales: an invoice and the loan that tracks what the customer still owes. */
async function getCreditInvoices(userId: string) {
	'use cache'

	cacheTag(
		getInvoicesGlobalTag(),
		getUserInvoicesTag(userId),
		getLoansGlobalTag(),
		getUserLoansTag(userId),
	)

	return await db
		.select({
			invoiceId: SalesInvoicesTable.id,
			invoiceNumber: SalesInvoicesTable.invoiceNumber,
			customerName: SalesInvoicesTable.customerName,
			loanId: LoansTable.id,
			dueDate: LoansTable.dueDate,
			totalDebt: LoansTable.totalDebt,
			installmensTotal: LoansTable.installmensTotal,
			isArchived: LoansTable.isArchived,
		})
		.from(SalesInvoicesTable)
		.innerJoin(LoansTable, eq(SalesInvoicesTable.loanId, LoansTable.id))
		.where(
			and(
				eq(SalesInvoicesTable.clerkUserId, userId),
				ne(SalesInvoicesTable.status, 'cancelled'),
			),
		)
}

/**
 * The dated things that can need attention, per source. Which of them are
 * overdue / due soon is decided in the browser (the user's "today" is theirs).
 * All three reads are cached and shared with the pages that show the data.
 */
export async function getReminderSources(
	userId: string,
): Promise<ReminderSources> {
	const [loansResult, todosResult, invoicesResult] = await Promise.allSettled([
		getLoans(userId),
		getTodos(userId),
		getCreditInvoices(userId),
	])

	const invoices =
		invoicesResult.status === 'fulfilled' ? invoicesResult.value : []
	// A credit sale's loan is shown once, as the invoice
	const invoiceLoanIds = new Set(invoices.map(invoice => invoice.loanId))

	return {
		loan:
			loansResult.status === 'fulfilled'
				? {
						ok: true,
						items: loansResult.value.flatMap((loan): ReminderItem[] => {
							// The earlier of the next installment due and the pay off date
							const dueDate = getLoanAttentionDate(loan)

							return loan.isArchived ||
								isLoanPaid(loan) ||
								dueDate == null ||
								invoiceLoanIds.has(loan.id)
								? []
								: [
										{
											key: `loan:${loan.id}`,
											source: 'loan',
											title: loan.name,
											dueDate,
											href: `/dashboard/loan/${loan.id}/edit`,
											amount: Math.max(
												(loan.totalDebt ?? 0) - (loan.installmensTotal ?? 0),
												0,
											),
											isAgainst: loan.isAgainst,
										},
									]
						}),
					}
				: { ok: false },
		todo:
			todosResult.status === 'fulfilled'
				? {
						ok: true,
						items: todosResult.value.flatMap((todo): ReminderItem[] =>
							todo.completed || todo.dueDate == null
								? []
								: [
										{
											key: `todo:${todo.id}`,
											source: 'todo',
											title: todo.name,
											dueDate: todo.dueDate,
											href: '/dashboard/todos',
											priority: todo.priority,
										},
									],
						),
					}
				: { ok: false },
		invoice:
			invoicesResult.status === 'fulfilled'
				? {
						ok: true,
						items: invoices.flatMap((invoice): ReminderItem[] =>
							invoice.isArchived ||
							isLoanPaid(invoice) ||
							invoice.dueDate == null
								? []
								: [
										{
											key: `invoice:${invoice.invoiceId}`,
											source: 'invoice',
											title: `${INVOICE_NUM_PREFIX}${invoice.invoiceNumber}`,
											customer: invoice.customerName,
											dueDate: invoice.dueDate,
											// The invoice lives in the inventory's sales history
											href: '/dashboard/inventory?sales=open',
											amount: Math.max(
												(invoice.totalDebt ?? 0) -
													(invoice.installmensTotal ?? 0),
												0,
											),
										},
									],
						),
					}
				: { ok: false },
	}
}
