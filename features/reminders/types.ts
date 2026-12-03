import type { TodoPriority } from '@/drizzle/schema/todos'

export type ReminderSource = 'loan' | 'todo' | 'invoice'

export const REMINDER_SOURCES = ['loan', 'todo', 'invoice'] as const

/** One dated thing that can need attention. Plain data: it crosses to the client. */
export type ReminderItem = {
	/** `source:id`, the key used to remember snoozed / dismissed reminders. */
	key: string
	source: ReminderSource
	title: string
	/** `YYYY-MM-DD` */
	dueDate: string
	/** Where "Open" goes (without the locale). */
	href: string
	/** Left to pay (loans and invoices). */
	amount?: number
	/** Loans: money the user owes (true) or is owed (false). */
	isAgainst?: boolean
	/** Invoices: who bought. */
	customer?: string
	/** To-do's. */
	priority?: TodoPriority
}

/** A source that failed to load is reported on its own; the others still show. */
export type SourceResult = { ok: true; items: ReminderItem[] } | { ok: false }

export type ReminderSources = Record<ReminderSource, SourceResult>
