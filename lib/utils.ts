import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
	CARD_BG_COLORS,
	CardBgColors,
	ENTRY_TYPES,
	FormEntryItemType,
} from '@/constants/types'
import { daysUntilDateString } from '@/lib/dates'
import { defaultLocale } from '@/i18n/routing'
import { routing } from '@/i18n/routing'

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs))
}

export function getCardBgColorNames() {
	return Object.keys(CARD_BG_COLORS) as CardBgColors[]
}

export function curencyFormatter(value: number, locale: string) {
	return new Intl.NumberFormat(locale || defaultLocale, {
		currency: 'USD',
		style: 'currency',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)
}

/**
 * Tidies whitespace only: the user's capitalisation is kept ("E2E", "iPhone").
 */
export function normalizeEntryName(word: string) {
	return word ? word.replace(/\s+/g, ' ').trim() : ''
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

export function getDueDateStatus(dueDate: string | null | undefined) {
	if (!dueDate) return { isOverdue: false, isDueToday: false }

	const days = daysUntilDateString(dueDate)

	return { isOverdue: days < 0, isDueToday: days === 0 }
}

/** Half a cent: amounts are stored as float32 (`real`), so sums can land a hair under the debt. */
export const PAID_TOLERANCE = 0.005

export function isLoanPaid(loan: {
	installmensTotal?: number | null
	totalDebt?: number | null
}) {
	const totalDebt = loan.totalDebt ?? 0

	return (
		totalDebt > 0 && (loan.installmensTotal ?? 0) >= totalDebt - PAID_TOLERANCE
	)
}
