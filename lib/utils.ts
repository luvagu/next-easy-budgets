import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
	BudgetEntryFields,
	CARD_BG_COLORS,
	CardBgColors,
	ENTRY_TYPES,
	FormEntryItemType,
	FormEntryType,
	LoanEntryFields,
} from '@/constants/types'
import { defaultLocale } from '@/i18n/routing'
import { routing } from '@/i18n/routing'

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs))
}

export function getCardBgColorNames() {
	return Object.keys(CARD_BG_COLORS) as CardBgColors[]
}

export function getCardBgColorsArray() {
	return Object.entries(CARD_BG_COLORS) as [
		CardBgColors,
		(typeof CARD_BG_COLORS)[CardBgColors],
	][]
}

export function curencyFormatter(value: number, locale: string) {
	return new Intl.NumberFormat(locale || defaultLocale, {
		currency: 'USD',
		style: 'currency',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)
}

export function normalizeEntryName(word: string) {
	// handle empty input
	if (!word) return ''

	// 1) collapse multiple spaces to one and trim ends
	const collapsed = word.replace(/\s+/g, ' ').trim()

	// 2) remove spaces around separators globally so "jun - jul" => "jun-jul"
	const normalized = collapsed.replace(/\s*([\-\/_])\s*/g, '$1')

	// 3) capitalize first character
	const capitalized =
		normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase()

	// 3) split by single space into tokens
	const tokens = capitalized.split(' ').map(tok => {
		// if token contains any separator, normalize casing and capitalize parts
		if (/[\/\-_]/.test(tok)) {
			let s = tok.toLowerCase()
			// capitalize first character
			if (s.length > 0) s = s.charAt(0).toUpperCase() + s.slice(1)
			// capitalize after separators
			s = s.replace(
				/([\-\/_])([a-z])/g,
				(_m, sep, ch) => sep + ch.toUpperCase(),
			)
			return s
		}

		// non-separator tokens: leave original token (trimmed-capitalized) as-is
		return tok
	})

	return tokens.join(' ')
}

export function capitalizeCustomerName(name: string) {
	// handle empty input
	if (!name) return ''

	return name
		.replace(/\s+/g, ' ')
		.trim()
		.split(' ')
		.map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
		.join(' ')
}

/**
 * Folds diacritical marks so search is accent-insensitive.
 * NFD decomposes 'á' → 'a' + combining acute (U+0301); stripping the
 * combining range (U+0300–U+036F) leaves the base letter.
 * Apply to both the query and the haystack for bidirectional matching:
 *   "a"  matches  "á", "à", "â" …
 *   "á"  matches  "a", "á" …
 *   "n"  matches  "ñ"
 */
export function foldDiacritics(str: string): string {
	return str
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
}

export function formatUsd(
	value: number,
	locale?: (typeof routing.locales)[number],
) {
	return new Intl.NumberFormat(locale ?? 'en-US', {
		style: 'currency',
		currency: 'USD',
		minimumFractionDigits: 2,
	}).format(value)
}

export function getItemsParentKey(entryItem: FormEntryItemType) {
	return entryItem === ENTRY_TYPES.EXPENSE
		? ENTRY_TYPES.BUDGET
		: ENTRY_TYPES.LOAN
}

export function getParentItemsKey(entry: FormEntryType) {
	return entry === ENTRY_TYPES.BUDGET
		? ENTRY_TYPES.EXPENSE
		: ENTRY_TYPES.INSTALLMENT
}

export function getEntryKey(entry: FormEntryType) {
	return entry === ENTRY_TYPES.BUDGET
		? ENTRY_TYPES.EXPENSE
		: ENTRY_TYPES.INSTALLMENT
}

interface PostgresError {
	code: string
}

// Check if an error is a Postgres error
export function isPostgresError(error: unknown): error is PostgresError {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		typeof (error as PostgresError).code === 'string'
	)
}

export function getDueDateStatus(dueDate: Date | null | undefined) {
	if (!dueDate) return { isOverdue: false, isDueToday: false }

	const today = new Date()
	today.setHours(0, 0, 0, 0)
	const dueDateNorm = new Date(new Date(dueDate).setHours(0, 0, 0, 0))

	return {
		isOverdue: dueDateNorm < today,
		isDueToday: dueDateNorm.getTime() === today.getTime(),
	}
}

export function isLoanPaid(loan: {
	installmensTotal?: number | null
	totalDebt?: number | null
}) {
	return (
		(loan.installmensTotal ?? 0) >= (loan.totalDebt ?? 0) &&
		(loan.totalDebt ?? 0) > 0
	)
}

export function getOverdueLoansCount(loans: LoanEntryFields[]) {
	return loans.filter(
		loan =>
			!isLoanPaid(loan) &&
			loan.dueDate &&
			getDueDateStatus(loan.dueDate).isOverdue,
	).length
}

export function getPaidLoansCount(loans: LoanEntryFields[]) {
	return loans.filter(isLoanPaid).length
}

export function getBudgetsSummary(budgets: BudgetEntryFields[]) {
	return budgets.reduce(
		(acc, budget) => ({
			grandBudgetsTotalQuota:
				acc.grandBudgetsTotalQuota + (budget.totalQuota ?? 0),
			grandBudgetsExpensesTotal:
				acc.grandBudgetsExpensesTotal + (budget.expensesTotal ?? 0),
			grandBudgetsAvailableQuota:
				acc.grandBudgetsAvailableQuota + (budget.availableQuota ?? 0),
		}),
		{
			grandBudgetsTotalQuota: 0,
			grandBudgetsExpensesTotal: 0,
			grandBudgetsAvailableQuota: 0,
		},
	)
}

export function getLoansSummary(loans: LoanEntryFields[]) {
	const initial = {
		grandLoansTotalDebt: 0,
		grandLoansInstallemtsTotal: 0,
		grandLoansDueAmoutTotal: 0,
	}

	const forLoans = loans.filter(loan => !loan.isAgainst)
	const againstLoans = loans.filter(loan => loan.isAgainst)

	return {
		for: forLoans.reduce(
			(acc, loan) => ({
				grandLoansTotalDebt: acc.grandLoansTotalDebt + (loan.totalDebt ?? 0),
				grandLoansInstallemtsTotal:
					acc.grandLoansInstallemtsTotal + (loan.installmensTotal ?? 0),
				grandLoansDueAmoutTotal:
					acc.grandLoansDueAmoutTotal + (loan.dueAmount ?? 0),
			}),
			{ ...initial },
		),
		against: againstLoans.reduce(
			(acc, loan) => ({
				grandLoansTotalDebt: acc.grandLoansTotalDebt + (loan.totalDebt ?? 0),
				grandLoansInstallemtsTotal:
					acc.grandLoansInstallemtsTotal + (loan.installmensTotal ?? 0),
				grandLoansDueAmoutTotal:
					acc.grandLoansDueAmoutTotal + (loan.dueAmount ?? 0),
			}),
			{ ...initial },
		),
	}
}
