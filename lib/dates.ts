/**
 * Calendar dates ("due date") travel as plain `YYYY-MM-DD` strings between the
 * database, server and client, so no time zone can shift them by a day. They
 * are only turned into a Date (at local midnight) to display or compare.
 */

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isDateOnlyString(value: unknown): value is string {
	return typeof value === 'string' && DATE_ONLY_RE.test(value)
}

/** Local calendar date of `date` as `YYYY-MM-DD`. */
export function toDateString(date: Date) {
	const year = String(date.getFullYear()).padStart(4, '0')
	const month = String(date.getMonth() + 1).padStart(2, '0')
	const day = String(date.getDate()).padStart(2, '0')

	return `${year}-${month}-${day}`
}

/** `YYYY-MM-DD` to a Date at local midnight (never shifted by the time zone). */
export function parseDateString(value: string) {
	const [year, month, day] = value.split('-').map(Number)

	return new Date(year, month - 1, day)
}

export function todayDateString() {
	return toDateString(new Date())
}

/** `YYYY-MM-DD` of today plus `days` (local calendar). */
export function addDaysToToday(days: number) {
	const date = new Date()
	date.setHours(0, 0, 0, 0)
	date.setDate(date.getDate() + days)

	return toDateString(date)
}

export function endOfMonthDateString() {
	const now = new Date()

	return toDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0))
}

/** Whole days from today to `value` (negative when it is in the past). */
export function daysUntilDateString(value: string) {
	const today = new Date()
	today.setHours(0, 0, 0, 0)

	return Math.round(
		(parseDateString(value).getTime() - today.getTime()) / 86_400_000,
	)
}
