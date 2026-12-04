import { addDaysToDate, addMonthsToDate } from '@/lib/dates'

/** How the rows are worked out from the total debt. */
export type PlanBy = 'count' | 'period' | 'amount'
export type PlanUnit = 'months' | 'weeks' | 'days' | 'payoff'
export type PlanInterval =
	'week' | 'biweekly' | 'fifteen' | 'monthly' | 'custom'

export type PlanInput = {
	/** The total debt to split. */
	debt: number
	by: PlanBy
	/** `by: 'count'` */
	count: number
	/** `by: 'amount'` */
	amount: number
	/** `by: 'period'`: "2 months", "6 weeks", "90 days" or until the pay off date. */
	periodValue: number
	periodUnit: PlanUnit
	payoffDate: string | null
	interval: PlanInterval
	/** Days between installments for `interval: 'custom'`. */
	everyDays: number
	/** Default: one interval from today. */
	firstDate: string | null
	today: string
}

export type PlanError =
	| 'no_debt'
	| 'no_amount'
	| 'no_count'
	| 'no_period'
	| 'no_payoff'
	| 'no_interval'
	| 'period_short'
	| 'too_many'

export type PlanRow = { date: string; amount: number }

export type PlanResult =
	| {
			ok: true
			rows: PlanRow[]
			firstDate: string
			/** Days between installments; null for a monthly plan. */
			stepDays: number | null
			/** Amount of every row but the last. */
			amount: number
			/** The last row takes what the rounding leaves. */
			lastAmount: number
	  }
	| { ok: false; error: PlanError; firstDate?: string }

export const MAX_PLAN_ROWS = 600

const INTERVAL_DAYS: Record<
	Exclude<PlanInterval, 'monthly' | 'custom'>,
	number
> = { week: 7, biweekly: 14, fifteen: 15 }

const toCents = (value: number) => Math.round(value * 100)

/**
 * The installments of a loan split from its total debt: by number of
 * installments, by time period (as many intervals as fit, counted from today),
 * or by amount per installment. Early rows are rounded to the cent and the last
 * one takes the difference, so the rows always add up to the debt.
 */
export function planInstallments(input: PlanInput): PlanResult {
	const { today } = input
	const monthly = input.interval === 'monthly'
	const fixedDays =
		input.interval === 'monthly' || input.interval === 'custom'
			? null
			: INTERVAL_DAYS[input.interval]
	const stepDays = monthly ? null : (fixedDays ?? Math.floor(input.everyDays))

	if (!monthly && !(stepDays != null && stepDays >= 1)) {
		return { ok: false, error: 'no_interval' }
	}

	const firstDate =
		input.firstDate ||
		(monthly
			? addMonthsToDate(today, 1)
			: addDaysToDate(today, stepDays as number))
	const dayOfMonth = Number(firstDate.slice(8))
	const dateAt = (index: number) =>
		monthly
			? addMonthsToDate(firstDate, index, dayOfMonth)
			: addDaysToDate(firstDate, index * (stepDays as number))

	const debt = toCents(input.debt)

	if (!(debt > 0)) return { ok: false, error: 'no_debt', firstDate }

	let count: number
	let amount: number

	if (input.by === 'count') {
		count = Math.floor(input.count)

		if (!(count >= 1)) return { ok: false, error: 'no_count', firstDate }
	} else if (input.by === 'amount') {
		amount = toCents(input.amount)

		if (!(amount > 0)) return { ok: false, error: 'no_amount', firstDate }

		count = Math.ceil(debt / amount)
	} else {
		let end: string

		if (input.periodUnit === 'payoff') {
			if (!input.payoffDate) return { ok: false, error: 'no_payoff', firstDate }

			end = input.payoffDate
		} else {
			const length = Math.floor(input.periodValue)

			if (!(length >= 1)) return { ok: false, error: 'no_period', firstDate }

			end =
				input.periodUnit === 'months'
					? addMonthsToDate(today, length)
					: addDaysToDate(
							today,
							input.periodUnit === 'weeks' ? length * 7 : length,
						)
		}

		count = 0

		while (count <= MAX_PLAN_ROWS && dateAt(count) <= end) count++

		if (count === 0) return { ok: false, error: 'period_short', firstDate }
	}

	if (count > MAX_PLAN_ROWS) return { ok: false, error: 'too_many', firstDate }

	const base = input.by === 'amount' ? amount! : Math.round(debt / count)
	const last = debt - base * (count - 1)

	// An amount per installment above the debt would leave a negative last row
	if (!(last > 0)) return { ok: false, error: 'no_amount', firstDate }

	const rows = Array.from({ length: count }, (_, index) => ({
		date: dateAt(index),
		amount: (index === count - 1 ? last : base) / 100,
	}))

	return {
		ok: true,
		rows,
		firstDate,
		stepDays,
		amount: base / 100,
		lastAmount: last / 100,
	}
}
