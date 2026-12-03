import type { CardBgColors } from '@/constants/types'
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

type LoanLike = {
	totalDebt?: number | null
	installmensTotal?: number | null
	dueDate?: Date | null
}

type BudgetLike = {
	totalQuota?: number | null
	expensesTotal?: number | null
}

function daysUntilDue(dueDate: Date) {
	const today = new Date()
	today.setHours(0, 0, 0, 0)
	const due = new Date(new Date(dueDate).setHours(0, 0, 0, 0))

	return Math.round((due.getTime() - today.getTime()) / 86_400_000)
}

export function getLoanStatus(loan: LoanLike): LoanStatus {
	if (isLoanPaid(loan)) return 'paid'

	if (loan.dueDate) {
		if (getDueDateStatus(loan.dueDate).isOverdue) return 'overdue'
		if (daysUntilDue(loan.dueDate) <= DUE_SOON_DAYS) return 'dueSoon'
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
			'border-green-600/40 text-green-700 dark:border-green-400/40 dark:text-green-400',
		bar: 'bg-green-600 dark:bg-green-400',
		text: 'text-green-700 dark:text-green-400',
	},
	healthy: {
		badge:
			'border-green-600/40 text-green-700 dark:border-green-400/40 dark:text-green-400',
		bar: 'bg-green-600 dark:bg-green-400',
		text: 'text-green-700 dark:text-green-400',
	},
	overdue: {
		badge:
			'border-red-600/40 text-red-700 dark:border-red-400/40 dark:text-red-400',
		bar: 'bg-red-600 dark:bg-red-400',
		text: 'text-red-700 dark:text-red-400',
	},
	over: {
		badge:
			'border-red-600/40 text-red-700 dark:border-red-400/40 dark:text-red-400',
		bar: 'bg-red-600 dark:bg-red-400',
		text: 'text-red-700 dark:text-red-400',
	},
	dueSoon: {
		badge:
			'border-amber-600/40 text-amber-700 dark:border-amber-400/40 dark:text-amber-400',
		bar: 'bg-amber-600 dark:bg-amber-400',
		text: 'text-amber-700 dark:text-amber-400',
	},
	warning: {
		badge:
			'border-amber-600/40 text-amber-700 dark:border-amber-400/40 dark:text-amber-400',
		bar: 'bg-amber-600 dark:bg-amber-400',
		text: 'text-amber-700 dark:text-amber-400',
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

	const dueTime = (entry: T) =>
		entry.dueDate ? new Date(entry.dueDate).getTime() : Number.POSITIVE_INFINITY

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
