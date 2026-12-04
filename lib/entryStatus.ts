import type { CardBgColors } from '@/constants/types'
import {
	countInstallmentsLeft,
	daysUntilDateString,
	nextDueDate,
	parseDateString,
	todayDateString,
	type ScheduleType,
} from '@/lib/dates'
import { getDueDateStatus, isLoanPaid } from '@/lib/utils'

/** Days before the due date at which an unpaid loan counts as "due soon". */
export const DUE_SOON_DAYS = 7
/** Share of a budget quota (0-1) at which a budget is "near its limit". */
export const BUDGET_WARNING_RATIO = 0.75

export type LoanStatus =
	'overdue' | 'dueSoon' | 'inProgress' | 'notStarted' | 'paid'
export type BudgetStatus = 'over' | 'warning' | 'healthy'
export type EntryStatus = LoanStatus | BudgetStatus

/** Ordered from most to least urgent. */
export const LOAN_STATUSES: LoanStatus[] = [
	'overdue',
	'dueSoon',
	'inProgress',
	'notStarted',
	'paid',
]
export const BUDGET_STATUSES: BudgetStatus[] = ['over', 'warning', 'healthy']

/** What a loan's amortization table (installments with a due date) still has to pay. */
export type ScheduledInfo = {
	/** Rows in the table. */
	total: number
	/** Rows not paid yet. */
	left: number
	/** The earliest row not paid yet. */
	next: {
		id: string
		name: string
		n: number
		dueDate: string
		amount: number
	} | null
	/** Due date of the row after `next`: the next due once `next` is paid. */
	afterNext: string | null
}

type ScheduledItem = {
	id: string
	name: string
	amount: number
	dueDate?: string | null
	isPaid?: boolean
}

/** Null when the loan has no amortization table (all its installments are plain payments). */
export function getScheduledInfo(items: ScheduledItem[]): ScheduledInfo | null {
	const rows = items
		.filter(item => item.dueDate != null)
		.sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string))

	if (rows.length === 0) return null

	const unpaid = rows.filter(row => row.isPaid === false)
	const first = unpaid[0]

	return {
		total: rows.length,
		left: unpaid.length,
		next: first
			? {
					id: first.id,
					name: first.name,
					n: rows.indexOf(first) + 1,
					dueDate: first.dueDate as string,
					amount: first.amount,
				}
			: null,
		afterNext: unpaid[1]?.dueDate ?? null,
	}
}

export type LoanLike = {
	/** Set for a loan with an amortization table (see `getScheduledInfo`). */
	scheduled?: ScheduledInfo | null
	totalDebt?: number | null
	installmensTotal?: number | null
	dueAmount?: number | null
	dueDate?: string | null
	settlementDate?: string | null
	scheduleType?: ScheduleType
	scheduleValue?: number | null
}

/**
 * The date that decides if an unpaid loan is overdue / due soon: the earlier of
 * the next installment due and the pay off date.
 */
export function getLoanAttentionDate(loan: LoanLike) {
	const dates = [loan.dueDate, loan.settlementDate].filter(
		(date): date is string => date != null,
	)

	return dates.length > 0 ? dates.reduce((a, b) => (a <= b ? a : b)) : null
}

/**
 * The one date a loan card shows: the next installment due for a recurring
 * schedule, otherwise the pay off date. Once the pay off date has passed it
 * takes over, since that is what makes the loan overdue.
 */
export function getLoanDisplayDate(
	loan: LoanLike,
): { kind: 'next' | 'settlement'; date: string } | null {
	const isRecurring = loan.scheduleType && loan.scheduleType !== 'none'

	if (!isRecurring) {
		const date = loan.settlementDate ?? loan.dueDate

		return date ? { kind: 'settlement', date } : null
	}

	if (loan.settlementDate && loan.settlementDate < todayDateString()) {
		return { kind: 'settlement', date: loan.settlementDate }
	}

	return loan.dueDate ? { kind: 'next', date: loan.dueDate } : null
}

/**
 * Installment size that pays the balance off by the pay off date, one per
 * schedule date left; null without a recurring schedule and pay off date.
 */
export function getSuggestedInstallment(loan: LoanLike) {
	if (isLoanPaid(loan)) return null

	// An amortization table says exactly what the next installment is
	if (loan.scheduled) {
		return loan.scheduled.next
			? { amount: loan.scheduled.next.amount, count: loan.scheduled.left }
			: null
	}

	if (!loan.scheduleType || loan.scheduleType === 'none') return null

	const count = countInstallmentsLeft(
		{
			scheduleType: loan.scheduleType,
			scheduleValue: loan.scheduleValue ?? null,
		},
		loan.dueDate ?? null,
		loan.settlementDate,
	)
	const remaining = Math.max(
		loan.dueAmount ?? (loan.totalDebt ?? 0) - (loan.installmensTotal ?? 0),
		0,
	)

	if (count === 0 || remaining <= 0) return null

	return { amount: Math.round((remaining / count) * 100) / 100, count }
}

type BudgetLike = {
	totalQuota?: number | null
	expensesTotal?: number | null
}

export function getLoanStatus(loan: LoanLike): LoanStatus {
	if (isLoanPaid(loan)) return 'paid'

	const attentionDate = getLoanAttentionDate(loan)

	if (attentionDate) {
		if (getDueDateStatus(attentionDate).isOverdue) return 'overdue'
		if (daysUntilDateString(attentionDate) <= DUE_SOON_DAYS) return 'dueSoon'
	}

	return (loan.installmensTotal ?? 0) > 0 ? 'inProgress' : 'notStarted'
}

export function getBudgetStatus(budget: BudgetLike): BudgetStatus {
	const quota = budget.totalQuota ?? 0
	const used = budget.expensesTotal ?? 0

	if (used > quota) return 'over'
	if (quota > 0 && used / quota >= BUDGET_WARNING_RATIO) return 'warning'

	return 'healthy'
}

export function getEntryStatus(
	type: 'loan' | 'budget',
	entry: LoanLike & BudgetLike,
): EntryStatus {
	return type === 'loan' ? getLoanStatus(entry) : getBudgetStatus(entry)
}

/** 0-100, safe for zero / missing totals (no NaN). */
export function getProgressPercent(
	current: number | null | undefined,
	max: number | null | undefined,
) {
	const total = max ?? 0
	if (total <= 0) return 0

	return Math.min(100, Math.max(0, ((current ?? 0) / total) * 100))
}

/**
 * Status colors: neutral by default, green (good), amber (soon / near limit),
 * red (overdue / over quota). Light theme uses the darker -600 shades so text
 * keeps 4.5:1 contrast; status is always shown with an icon and text too.
 */
export const STATUS_STYLES: Record<
	EntryStatus,
	{ badge: string; bar: string; text: string }
> = {
	paid: {
		badge:
			'border-green-600/40 text-green-700 dark:border-[#6dd48d]/40 dark:text-[#6dd48d]',
		bar: 'bg-green-600 dark:bg-[#6dd48d]',
		text: 'text-green-700 dark:text-[#6dd48d]',
	},
	healthy: {
		badge:
			'border-green-600/40 text-green-700 dark:border-[#6dd48d]/40 dark:text-[#6dd48d]',
		bar: 'bg-green-600 dark:bg-[#6dd48d]',
		text: 'text-green-700 dark:text-[#6dd48d]',
	},
	overdue: {
		badge:
			'border-red-600/40 text-red-700 dark:border-[#f88684]/40 dark:text-[#f88684]',
		bar: 'bg-red-600 dark:bg-[#f88684]',
		text: 'text-red-700 dark:text-[#f88684]',
	},
	over: {
		badge:
			'border-red-600/40 text-red-700 dark:border-[#f88684]/40 dark:text-[#f88684]',
		bar: 'bg-red-600 dark:bg-[#f88684]',
		text: 'text-red-700 dark:text-[#f88684]',
	},
	dueSoon: {
		badge:
			'border-amber-600/40 text-amber-700 dark:border-[#ebbd57]/40 dark:text-[#ebbd57]',
		bar: 'bg-amber-600 dark:bg-[#ebbd57]',
		text: 'text-amber-700 dark:text-[#ebbd57]',
	},
	warning: {
		badge:
			'border-amber-600/40 text-amber-700 dark:border-[#ebbd57]/40 dark:text-[#ebbd57]',
		bar: 'bg-amber-600 dark:bg-[#ebbd57]',
		text: 'text-amber-700 dark:text-[#ebbd57]',
	},
	inProgress: {
		badge: 'border-border text-muted-foreground',
		bar: 'bg-neutral-500 dark:bg-neutral-400',
		text: 'text-muted-foreground',
	},
	notStarted: {
		badge: 'border-border text-muted-foreground',
		bar: 'bg-neutral-500 dark:bg-neutral-400',
		text: 'text-muted-foreground',
	},
}

/**
 * The user-chosen card color is kept as an accent (top border + dot) instead of
 * tinting the whole card, so status colors stay readable.
 */
export const CARD_ACCENT_COLORS: Record<
	CardBgColors,
	{ border: string; dot: string }
> = {
	white: { border: 'border-t-neutral-400', dot: 'bg-neutral-400' },
	orange: { border: 'border-t-orange-400', dot: 'bg-orange-400' },
	yellow: { border: 'border-t-yellow-400', dot: 'bg-yellow-400' },
	lime: { border: 'border-t-lime-400', dot: 'bg-lime-400' },
	emerald: { border: 'border-t-emerald-400', dot: 'bg-emerald-400' },
	green: { border: 'border-t-green-400', dot: 'bg-green-400' },
	cyan: { border: 'border-t-cyan-400', dot: 'bg-cyan-400' },
	sky: { border: 'border-t-sky-400', dot: 'bg-sky-400' },
	blue: { border: 'border-t-blue-400', dot: 'bg-blue-400' },
	violet: { border: 'border-t-violet-400', dot: 'bg-violet-400' },
	pink: { border: 'border-t-pink-400', dot: 'bg-pink-400' },
}

/** Lower-cases and strips accents so "cafe" finds "Café". */
export function normalizeSearch(value: string) {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim()
}

type SortableEntry = LoanLike & BudgetLike & { name: string; id: string }

/**
 * Sorts a copy of `entries`. The incoming order is "recently updated first"
 * (the DB order), and `Array#sort` is stable, so ties keep that order.
 *  - urgency: most urgent status first, then soonest due date (loans)
 *  - due: soonest due date first, no date last (loans)
 *  - name: A-Z, locale aware; amount: largest total first; recent: DB order
 */
export function sortEntries<T extends SortableEntry>(
	entries: T[],
	sort: 'urgency' | 'recent' | 'name' | 'amount' | 'due',
	isLoan: boolean,
) {
	const rank = (entry: T) =>
		isLoan
			? LOAN_STATUSES.indexOf(getLoanStatus(entry))
			: BUDGET_STATUSES.indexOf(getBudgetStatus(entry))

	const dueTime = (entry: T) => {
		const date = getLoanAttentionDate(entry)

		return date ? parseDateString(date).getTime() : Number.POSITIVE_INFINITY
	}

	const total = (entry: T) => (isLoan ? entry.totalDebt : entry.totalQuota) ?? 0

	const sorted = [...entries]

	switch (sort) {
		case 'urgency':
			return sorted.sort(
				(a, b) => rank(a) - rank(b) || (isLoan ? dueTime(a) - dueTime(b) : 0),
			)
		case 'due':
			return sorted.sort((a, b) => dueTime(a) - dueTime(b))
		case 'name':
			return sorted.sort((a, b) =>
				a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
			)
		case 'amount':
			return sorted.sort((a, b) => total(b) - total(a))
		default:
			return sorted
	}
}

export type LoanScheduleHints = {
	/** Installment size that finishes by the pay off date. */
	suggestedAmount: number | null
	/** The next due date once another installment is added. */
	nextDueAfter: string | null
}

/** What the add-installment form tells about the loan's schedule. */
export function getLoanScheduleHints(loan: LoanLike): LoanScheduleHints | null {
	if (isLoanPaid(loan)) return null

	if (loan.scheduled) {
		return {
			suggestedAmount: loan.scheduled.next?.amount ?? null,
			nextDueAfter: loan.scheduled.afterNext,
		}
	}

	if (!loan.scheduleType || loan.scheduleType === 'none') return null

	return {
		suggestedAmount: getSuggestedInstallment(loan)?.amount ?? null,
		nextDueAfter: nextDueDate(
			{
				scheduleType: loan.scheduleType,
				scheduleValue: loan.scheduleValue ?? null,
			},
			loan.dueDate ?? null,
			{ settlementDate: loan.settlementDate },
		),
	}
}
