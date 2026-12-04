/**
 * Calendar dates ("due date") travel as plain `YYYY-MM-DD` strings between the
 * database, server and client, so no time zone can shift them by a day. They
 * are only turned into a Date (at local midnight) to display or compare.
 */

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

/** Whole days from `to` to `from` (negative when `from` is the earlier date). */
export function daysBetweenDateStrings(from: string, to: string) {
	return Math.round(
		(parseDateString(from).getTime() - parseDateString(to).getTime()) /
			86_400_000,
	)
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

/* ---------------------------------------------------------------------------
 * Loan installment schedules. All dates stay `YYYY-MM-DD` strings (see top).
 * ------------------------------------------------------------------------- */

export type ScheduleType = 'none' | 'monthly' | 'interval'

export type LoanSchedule = {
	scheduleType: ScheduleType
	scheduleValue: number | null
}

/** `YYYY-MM-DD` plus `days` (local calendar, any sign). */
export function addDaysToDate(value: string, days: number) {
	const date = parseDateString(value)
	date.setDate(date.getDate() + days)

	return toDateString(date)
}

/** Day `day` of the given month, or the month's last day when it is shorter. */
function clampedMonthDate(year: number, monthIndex: number, day: number) {
	const lastDay = new Date(year, monthIndex + 1, 0).getDate()

	return new Date(year, monthIndex, Math.min(day, lastDay))
}

/**
 * `value` plus `months` calendar months, on day `day` (default: the day of
 * `value`); a month too short for it falls on its last day.
 */
export function addMonthsToDate(value: string, months: number, day?: number) {
	const start = parseDateString(value)

	return toDateString(
		clampedMonthDate(
			start.getFullYear(),
			start.getMonth() + months,
			day ?? start.getDate(),
		),
	)
}

/**
 * First occurrence of "day N of the month" after `after` (or on it when
 * `inclusive`). Days beyond a month's length fall on its last day.
 */
export function nextMonthlyDate(day: number, after: string, inclusive = false) {
	const start = parseDateString(after)

	for (let i = 0; i < 14; i++) {
		const candidate = clampedMonthDate(
			start.getFullYear(),
			start.getMonth() + i,
			day,
		)

		if (inclusive ? candidate >= start : candidate > start) {
			return toDateString(candidate)
		}
	}

	return after
}

function isRecurring(schedule: LoanSchedule): schedule is LoanSchedule & {
	scheduleType: 'monthly' | 'interval'
	scheduleValue: number
} {
	return (
		(schedule.scheduleType === 'monthly' ||
			schedule.scheduleType === 'interval') &&
		schedule.scheduleValue != null &&
		schedule.scheduleValue > 0
	)
}

/** One step of the schedule after `from`. */
function stepSchedule(
	schedule: LoanSchedule & { scheduleValue: number },
	from: string,
) {
	return schedule.scheduleType === 'monthly'
		? nextMonthlyDate(schedule.scheduleValue, from)
		: addDaysToDate(from, schedule.scheduleValue)
}

/**
 * The first due date of a new (or re-scheduled) loan: the next "day N" for a
 * monthly schedule, `firstDue` (or today + N) for an interval, never later than
 * the settlement date. `none` has no schedule: the settlement date is the date.
 */
export function initialDueDate(
	schedule: LoanSchedule,
	{
		firstDue,
		settlementDate,
		today = todayDateString(),
	}: {
		firstDue?: string | null
		settlementDate?: string | null
		today?: string
	},
) {
	if (!isRecurring(schedule)) return settlementDate ?? null

	const due =
		schedule.scheduleType === 'monthly'
			? nextMonthlyDate(schedule.scheduleValue, today, true)
			: (firstDue ?? addDaysToDate(today, schedule.scheduleValue))

	return settlementDate && due > settlementDate ? settlementDate : due
}

/**
 * The next installment due date after an installment was added: one schedule
 * step from the current date (more while that is still in the past), never
 * later than the settlement date. Unchanged without a recurring schedule.
 */
export function nextDueDate(
	schedule: LoanSchedule,
	current: string | null,
	{
		settlementDate,
		today = todayDateString(),
	}: { settlementDate?: string | null; today?: string } = {},
) {
	if (!isRecurring(schedule)) return current

	let due = current ?? addDaysToDate(today, -1)

	do {
		due = stepSchedule(schedule, due)
	} while (due < today)

	return settlementDate && due > settlementDate ? settlementDate : due
}

/** Installments still to come from `next` up to and including `settlementDate`. */
export function countInstallmentsLeft(
	schedule: LoanSchedule,
	next: string | null,
	settlementDate: string | null | undefined,
) {
	if (!isRecurring(schedule) || !next || !settlementDate) return 0

	let count = 0
	let due = next

	// The last installment falls on the settlement date when the schedule
	// would step past it (see `nextDueDate`).
	while (due <= settlementDate && count < 600) {
		count++

		if (due >= settlementDate) break

		const following = stepSchedule(schedule, due)
		due = following > settlementDate ? settlementDate : following
	}

	return count
}

/**
 * "today" / "tomorrow" / "in 3 days" / "yesterday" for dates within a week of
 * today, null further away (callers fall back to a coarser relative time).
 */
export function relativeDayText(value: string, locale: string) {
	const days = daysUntilDateString(value)

	if (Math.abs(days) >= 7) return null

	return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
		days,
		'day',
	)
}
