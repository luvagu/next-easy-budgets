import { parseDateString, toDateString } from '@/lib/dates'

export const RECURRENCES = [
	'daily',
	'weekdays',
	'weekly',
	'monthly',
	'yearly',
] as const
export type Recurrence = (typeof RECURRENCES)[number]

/** Adds months, keeping the day of the month when it exists (31 Jan + 1 month = 28/29 Feb). */
function addMonths(date: Date, months: number) {
	const target = new Date(date.getFullYear(), date.getMonth() + months, 1)
	const lastDay = new Date(
		target.getFullYear(),
		target.getMonth() + 1,
		0,
	).getDate()
	target.setDate(Math.min(date.getDate(), lastDay))

	return target
}

/** One step of the repeat after a date. */
function step(date: Date, recurrence: Recurrence) {
	switch (recurrence) {
		case 'daily':
			return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
		case 'weekdays': {
			const next = new Date(
				date.getFullYear(),
				date.getMonth(),
				date.getDate() + 1,
			)
			// Saturday and Sunday are skipped
			while (next.getDay() === 0 || next.getDay() === 6) {
				next.setDate(next.getDate() + 1)
			}

			return next
		}
		case 'weekly':
			return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7)
		case 'monthly':
			return addMonths(date, 1)
		case 'yearly':
			return addMonths(date, 12)
	}
}

/**
 * The due date a repeating task moves to when it is completed: the next step
 * after its current due date that is still after today (so an overdue task
 * does not come back already overdue, and finishing early keeps the rhythm).
 * Dates are `YYYY-MM-DD`.
 */
export function nextOccurrence(
	dueDate: string,
	recurrence: Recurrence,
	today: string,
) {
	let next = toDateString(step(parseDateString(dueDate), recurrence))

	// Strings of this shape sort like dates; the cap stops a runaway loop
	for (let i = 0; i < 4000 && next <= today; i++) {
		next = toDateString(step(parseDateString(next), recurrence))
	}

	return next
}

/**
 * The server cannot know the user's calendar day, so the browser sends it.
 * Anything further than a day and a half from the server's own clock is not a
 * real time zone offset.
 */
export function isPlausibleToday(today: string, now = new Date()) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return false
	const day = Date.parse(`${today}T12:00:00Z`)

	return Number.isFinite(day) && Math.abs(day - now.getTime()) <= 36 * 3600_000
}
