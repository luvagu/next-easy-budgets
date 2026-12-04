/**
 * Reads an amortization table (the installment schedule of a loan) out of the
 * text of a PDF and works out what the loan form needs: total debt, pay off
 * date and installment schedule.
 *
 * Pure functions only (no pdf.js here), so they can be tested with plain
 * fixtures. `lib/pdfText.ts` turns a PDF file into the `TextItem`s used below.
 */
import { toDateString } from '@/lib/dates'

/** A piece of text with its position on a page (PDF units, y grows upwards). */
export type TextItem = {
	str: string
	x: number
	width: number
	y: number
	page: number
}

export type AmortizationRow = {
	/** `YYYY-MM-DD` */
	date: string
	amount: number
}

export type ParseResult =
	| { ok: true; rows: AmortizationRow[] }
	| { ok: false; reason: 'no_text' | 'no_table' }

export type ScheduleSummary = {
	count: number
	totalDebt: number
	firstDate: string
	settlementDate: string
	scheduleType: 'monthly' | 'interval'
	scheduleValue: number
	/** First installment still to come: only worked out for "every N days". */
	dueDate: string | null
	/** The dates follow no clean monthly / every N days pattern. */
	irregular: boolean
}

type Token = { text: string; cx: number }
type Line = { text: string; tokens: Token[] }

const LINE_TOLERANCE = 3
const COLUMN_TOLERANCE = 30

/* ------------------------------------------------------------------ */
/* Lines                                                               */
/* ------------------------------------------------------------------ */

/** Splits an item on whitespace, estimating where each word sits. */
function tokenize(item: TextItem): Token[] {
	const tokens: Token[] = []
	const length = Math.max(item.str.length, 1)

	for (const match of item.str.matchAll(/\S+/g)) {
		const middle = (match.index + match[0].length / 2) / length

		tokens.push({ text: match[0], cx: item.x + item.width * middle })
	}

	return tokens
}

/** Rows of text: items on the same page with (nearly) the same y, left to right. */
export function groupLines(items: TextItem[]): Line[] {
	const sorted = items
		.filter(item => item.str.trim() !== '')
		.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)

	const groups: TextItem[][] = []

	for (const item of sorted) {
		const group = groups[groups.length - 1]
		const last = group?.[0]

		if (
			group &&
			last &&
			last.page === item.page &&
			Math.abs(last.y - item.y) <= LINE_TOLERANCE
		) {
			group.push(item)
		} else {
			groups.push([item])
		}
	}

	return groups.map(group => {
		const ordered = [...group].sort((a, b) => a.x - b.x)

		return {
			text: ordered.map(item => item.str.trim()).join(' '),
			tokens: ordered.flatMap(tokenize),
		}
	})
}

/* ------------------------------------------------------------------ */
/* Amounts                                                             */
/* ------------------------------------------------------------------ */

const AMOUNT = /^\(?-?\$?(?:\d{1,3}(?:[.,]\d{3})+|\d+)[.,]\d{2}\)?$/

/**
 * "1,488.43", "1.488,43", "$1488.43" -> 1488.43. The decimal separator is the
 * last one, followed by exactly two digits. Null when it is not an amount.
 */
export function parseAmount(value: string) {
	const text = value.trim()

	if (!AMOUNT.test(text)) return null

	const digits = text.replace(/[^\d.,]/g, '')
	const amount = Number(
		`${digits.slice(0, -3).replace(/[.,]/g, '')}.${digits.slice(-2)}`,
	)

	return Number.isFinite(amount) ? amount : null
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

const MONTHS: Record<string, number> = {
	jan: 1,
	ene: 1,
	feb: 2,
	mar: 3,
	apr: 4,
	abr: 4,
	may: 5,
	jun: 6,
	jul: 7,
	aug: 8,
	ago: 8,
	sep: 9,
	set: 9,
	oct: 10,
	nov: 11,
	dec: 12,
	dic: 12,
}

/**
 * A date as written. `fixed` dates know their month and day (`a` = month,
 * `b` = day); numeric ones such as 03/04/2026 only know the two numbers in
 * the order they were written (`a`, `b`).
 */
type RawDate = { year: number; a: number; b: number; fixed: boolean }

function monthFromName(name: string) {
	return MONTHS[name.normalize('NFD').slice(0, 3).toLowerCase()]
}

const ISO_DATE = /(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/
const NUMERIC_DATE =
	/(?<![\d.,/-])(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?![\d,]|[.]\d)/
const DAY_MONTH_NAME =
	/(?<!\d)(\d{1,2})[\s./-]+([A-Za-zÀ-ÿ]{3,10})\.?[\s./,-]+(\d{4})(?!\d)/
const MONTH_NAME_DAY = /([A-Za-zÀ-ÿ]{3,10})\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/

/** The first date written in `text`, or null. */
function findDate(text: string): RawDate | null {
	const iso = ISO_DATE.exec(text)

	if (iso) {
		return { year: +iso[1], a: +iso[2], b: +iso[3], fixed: true }
	}

	const numeric = NUMERIC_DATE.exec(text)
	const dayMonth = DAY_MONTH_NAME.exec(text)
	const monthDay = MONTH_NAME_DAY.exec(text)

	// Earliest in the line wins
	const candidates: { index: number; date: RawDate }[] = []

	if (numeric)
		candidates.push({ index: numeric.index, date: numericDate(numeric) })

	for (const [match, date] of [
		[dayMonth, dayMonth && namedDate(dayMonth[2], +dayMonth[1], +dayMonth[3])],
		[monthDay, monthDay && namedDate(monthDay[1], +monthDay[2], +monthDay[3])],
	] as const) {
		if (match && date) candidates.push({ index: match.index, date })
	}

	const found = candidates.sort((x, y) => x.index - y.index)[0]

	return found?.date ?? null
}

function numericDate(match: RegExpExecArray): RawDate {
	return { year: +match[3], a: +match[1], b: +match[2], fixed: false }
}

function namedDate(name: string, day: number, year: number): RawDate | null {
	const month = monthFromName(name)

	return month ? { year, a: month, b: day, fixed: true } : null
}

/** `YYYY-MM-DD`, or null for a day that does not exist (31/02/2026). */
function toIso(year: number, month: number, day: number) {
	const date = new Date(year, month - 1, day)

	if (
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		return null
	}

	return toDateString(date)
}

type Order = 'dmy' | 'mdy'

function resolveDate(raw: RawDate, order: Order) {
	if (raw.fixed) return toIso(raw.year, raw.a, raw.b)

	return order === 'dmy'
		? toIso(raw.year, raw.b, raw.a)
		: toIso(raw.year, raw.a, raw.b)
}

const MIN_PLAUSIBLE_GAP = 5

/** Median number of days between consecutive dates read in `order`. */
function medianGap(raws: RawDate[], order: Order) {
	const dates = raws.map(raw => resolveDate(raw, order) as string)
	const gaps = dates
		.slice(1)
		.map((date, i) => Math.abs(daysBetween(dates[i], date)))
		.sort((a, b) => a - b)

	return gaps[Math.floor(gaps.length / 2)] ?? 0
}

/**
 * Day first or month first for all-numeric dates: whichever reading gives
 * valid dates in ascending order (a schedule never goes back in time); when
 * both do (03/04/2026 ...), the language of the app decides.
 */
function chooseOrder(raws: RawDate[], locale: string): Order {
	const fallback: Order = locale.startsWith('es') ? 'dmy' : 'mdy'
	const ambiguous = raws.filter(raw => !raw.fixed)

	if (ambiguous.length === 0) return fallback

	const works = (order: Order) => {
		const dates = raws.map(raw => resolveDate(raw, order))

		return (
			dates.every(date => date != null) &&
			dates.every((date, i) => i === 0 || date >= (dates[i - 1] as string))
		)
	}

	const dmy = works('dmy')
	const mdy = works('mdy')

	if (dmy && !mdy) return 'dmy'
	if (mdy && !dmy) return 'mdy'
	if (!dmy && !mdy) return fallback

	// 08/01, 08/02 ... reads as monthly one way and as one day apart the other:
	// installments are never that close together
	const gap = (order: Order) => medianGap(raws, order)
	const [dmyGap, mdyGap] = [gap('dmy'), gap('mdy')]

	if (dmyGap >= MIN_PLAUSIBLE_GAP && mdyGap < MIN_PLAUSIBLE_GAP) return 'dmy'
	if (mdyGap >= MIN_PLAUSIBLE_GAP && dmyGap < MIN_PLAUSIBLE_GAP) return 'mdy'

	return fallback
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

type Amount = { value: number; cx: number }
type TableRow = { date: RawDate; amounts: Amount[] }

const PRIMARY_HEADER =
	/^(cuota|cuotas|installment|installments|payment|dividendo|pago)$/i
const SECONDARY_HEADER = /^(total|monto|valor|importe|amount)$/i
// "N° Cuota", "Fecha de pago": the column is a number or a date, not the amount
const NOT_AMOUNT_PREFIX =
	/^(n[°ºo.]*|nro\.?|num\.?|n[uú]mero|#|fecha|date|de|of)$/i

function amountsOf(line: Line): Amount[] {
	return line.tokens.flatMap(token => {
		const value = parseAmount(token.text)

		return value == null ? [] : [{ value, cx: token.cx }]
	})
}

function nearest(amounts: Amount[], cx: number) {
	return amounts.reduce<Amount | null>(
		(best, amount) =>
			best == null || Math.abs(amount.cx - cx) < Math.abs(best.cx - cx)
				? amount
				: best,
		null,
	)
}

/** Strictly shrinking values: the outstanding balance, not the installment. */
function isShrinking(values: number[]) {
	return (
		values.length >= 3 && values.every((v, i) => i === 0 || v < values[i - 1])
	)
}

/** x of the column titled like an installment, if the table has such a header. */
function findHeaderColumn(lines: Line[]) {
	for (const pattern of [PRIMARY_HEADER, SECONDARY_HEADER]) {
		for (const line of lines) {
			for (const [i, token] of line.tokens.entries()) {
				const previous = line.tokens[i - 1]?.text

				if (
					pattern.test(token.text.replace(/[:.]$/, '')) &&
					!(previous && NOT_AMOUNT_PREFIX.test(previous))
				) {
					return token.cx
				}
			}
		}
	}

	return null
}

/** Without a header: the column of equal amounts (the installment is constant). */
function findConstantColumn(rows: TableRow[]) {
	const clusters: { cx: number; members: Map<number, Amount> }[] = []

	for (const [rowIndex, row] of rows.entries()) {
		for (const amount of row.amounts) {
			const cluster = clusters.find(
				c => Math.abs(c.cx - amount.cx) <= COLUMN_TOLERANCE,
			)

			if (cluster) {
				if (!cluster.members.has(rowIndex))
					cluster.members.set(rowIndex, amount)
			} else {
				clusters.push({ cx: amount.cx, members: new Map([[rowIndex, amount]]) })
			}
		}
	}

	let best: { cx: number; constancy: number; sum: number } | null = null

	for (const cluster of clusters) {
		const values = [...cluster.members.values()].map(m => m.value)

		if (values.length < rows.length * 0.6 || isShrinking(values)) continue

		const counts = new Map<number, number>()
		for (const value of values) {
			counts.set(value, (counts.get(value) ?? 0) + 1)
		}
		const constancy = Math.max(...counts.values()) / values.length
		const sum = values.reduce((total, value) => total + value, 0)

		if (
			best == null ||
			constancy > best.constancy ||
			(constancy === best.constancy && sum > best.sum)
		) {
			best = { cx: cluster.cx, constancy, sum }
		}
	}

	return best?.cx ?? null
}

/**
 * Finds the schedule rows (a due date and the installment amount) in the text
 * of a PDF. `locale` only breaks ties for dates like 03/04/2026.
 */
export function parseAmortization(
	items: TextItem[],
	locale = 'en',
): ParseResult {
	const lines = groupLines(items)

	if (lines.length === 0) return { ok: false, reason: 'no_text' }

	const rows: TableRow[] = []
	const otherLines: Line[] = []

	for (const line of lines) {
		const date = findDate(line.text)
		const amounts = amountsOf(line)

		if (date && amounts.length > 0) rows.push({ date, amounts })
		else otherLines.push(line)
	}

	if (rows.length < 2) return { ok: false, reason: 'no_table' }

	const headerCx = findHeaderColumn(otherLines)
	let columnCx = headerCx

	if (headerCx != null) {
		const picked = rows.map(row => nearest(row.amounts, headerCx)?.value ?? 0)

		// The header sat over the balance column: look at the numbers instead
		if (isShrinking(picked)) columnCx = null
	}

	columnCx ??= findConstantColumn(rows)

	if (columnCx == null) return { ok: false, reason: 'no_table' }

	const order = chooseOrder(
		rows.map(row => row.date),
		locale,
	)
	const result: AmortizationRow[] = []

	for (const row of rows) {
		const date = resolveDate(row.date, order)
		const amount = nearest(row.amounts, columnCx)?.value

		if (date && amount && amount > 0) result.push({ date, amount })
	}

	if (result.length < 2) return { ok: false, reason: 'no_table' }

	result.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

	return { ok: true, rows: result }
}

/* ------------------------------------------------------------------ */
/* Loan fields                                                         */
/* ------------------------------------------------------------------ */

function lastDayOfMonth(date: string) {
	const [year, month] = date.split('-').map(Number)

	return new Date(year, month, 0).getDate()
}

function daysBetween(from: string, to: string) {
	const [y1, m1, d1] = from.split('-').map(Number)
	const [y2, m2, d2] = to.split('-').map(Number)

	return Math.round(
		(Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
	)
}

function mostCommon(values: number[]) {
	const counts = new Map<number, number>()

	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)

	return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
}

/** Total debt, pay off date and schedule of the loan the rows belong to. */
export function summarizeSchedule(
	rows: AmortizationRow[],
	today: string,
): ScheduleSummary | null {
	if (rows.length === 0) return null

	const dates = rows.map(row => row.date)
	const firstDate = dates[0]
	const settlementDate = dates[dates.length - 1]
	const totalDebt =
		Math.round(rows.reduce((total, row) => total + row.amount, 0) * 100) / 100
	const base = { count: rows.length, totalDebt, firstDate, settlementDate }

	const days = dates.map(date => Number(date.slice(8)))
	const commonDay = mostCommon(days)

	// Every date on the same day of the month (a short month falls on its last day)
	const monthly = dates.every((date, i) => {
		const sameDay =
			days[i] === commonDay ||
			(days[i] === lastDayOfMonth(date) && days[i] < commonDay)
		const [y, m] = date.split('-').map(Number)
		const [py, pm] = i === 0 ? [y, m - 1] : dates[i - 1].split('-').map(Number)

		return sameDay && (y - py) * 12 + (m - pm) === 1
	})

	if (monthly || dates.length === 1) {
		return {
			...base,
			scheduleType: 'monthly',
			scheduleValue: commonDay,
			dueDate: null,
			irregular: false,
		}
	}

	const gaps = dates.slice(1).map((date, i) => daysBetween(dates[i], date))

	if (gaps.every(gap => gap === gaps[0]) && gaps[0] >= 1 && gaps[0] <= 365) {
		return {
			...base,
			scheduleType: 'interval',
			scheduleValue: gaps[0],
			// The create form rejects a first due date in the past
			dueDate: dates.find(date => date >= today) ?? settlementDate,
			irregular: false,
		}
	}

	return {
		...base,
		scheduleType: 'monthly',
		scheduleValue: commonDay,
		dueDate: null,
		irregular: true,
	}
}
