import { addDaysToToday, daysUntilDateString } from '@/lib/dates'
import {
	REMINDER_SOURCES,
	type ReminderItem,
	type ReminderSource,
	type ReminderSources,
} from '../types'

export type ReminderGroup = 'overdue' | 'today' | 'upcoming'

export const WINDOW_OPTIONS = [3, 7, 14] as const
export type WindowDays = (typeof WINDOW_OPTIONS)[number]

export type ReminderSettings = {
	/** How far ahead "upcoming" looks. */
	windowDays: WindowDays
	todos: boolean
	invoices: boolean
	/** One browser notification per session for overdue / due today. */
	browserNotifications: boolean
}

export type ReminderState = {
	/** key to the due date it was dismissed for: a new due date brings it back. */
	dismissed: Record<string, string>
	/** key to the day it comes back and the due date it was snoozed for. */
	snoozed: Record<string, { until: string; dueDate: string }>
	settings: ReminderSettings
}

export const DEFAULT_SETTINGS: ReminderSettings = {
	windowDays: 7,
	todos: true,
	invoices: true,
	browserNotifications: false,
}

export const EMPTY_STATE: ReminderState = {
	dismissed: {},
	snoozed: {},
	settings: DEFAULT_SETTINGS,
}

export type ClassifiedReminder = ReminderItem & {
	/** Whole days from today (negative: overdue). */
	days: number
	group: ReminderGroup
}

export type RemindersModel = {
	items: ClassifiedReminder[]
	/** Sources that could not be loaded. */
	failed: ReminderSource[]
	/** Snoozed or dismissed right now (and still within the window). */
	hiddenCount: number
	overdue: number
	today: number
	total: number
	bySource: Record<ReminderSource, { total: number; overdue: number }>
}

export const EMPTY_MODEL: RemindersModel = {
	items: [],
	failed: [],
	hiddenCount: 0,
	overdue: 0,
	today: 0,
	total: 0,
	bySource: {
		loan: { total: 0, overdue: 0 },
		todo: { total: 0, overdue: 0 },
		invoice: { total: 0, overdue: 0 },
	},
}

export function tomorrowDateString() {
	return addDaysToToday(1)
}

/** Reads the stored JSON defensively: anything unexpected falls back to defaults. */
export function parseState(raw: string | null): ReminderState {
	if (raw == null) return EMPTY_STATE

	try {
		const value = JSON.parse(raw) as Partial<ReminderState> | null
		const settings: Partial<ReminderSettings> = value?.settings ?? {}

		return {
			dismissed: isRecord(value?.dismissed) ? value.dismissed : {},
			snoozed: isRecord(value?.snoozed) ? value.snoozed : {},
			settings: {
				windowDays: WINDOW_OPTIONS.includes(settings.windowDays as WindowDays)
					? (settings.windowDays as WindowDays)
					: DEFAULT_SETTINGS.windowDays,
				todos: settings.todos !== false,
				invoices: settings.invoices !== false,
				browserNotifications: settings.browserNotifications === true,
			},
		}
	} catch {
		return EMPTY_STATE
	}
}

function isRecord(value: unknown): value is Record<string, never> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Turns the loaded sources into what the user sees today: only dated items that
 * are overdue, due today or due within the window, minus the snoozed and
 * dismissed ones, most urgent first.
 */
export function buildModel(
	sources: ReminderSources,
	state: ReminderState,
	today: string,
): RemindersModel {
	const { settings } = state
	const enabled: Record<ReminderSource, boolean> = {
		loan: true,
		todo: settings.todos,
		invoice: settings.invoices,
	}

	const failed: ReminderSource[] = []
	const items: ClassifiedReminder[] = []
	let hiddenCount = 0

	for (const source of REMINDER_SOURCES) {
		if (!enabled[source]) continue
		const result = sources[source]

		if (!result.ok) {
			failed.push(source)
			continue
		}

		for (const item of result.items) {
			const days = daysUntilDateString(item.dueDate)
			if (days > settings.windowDays) continue

			if (state.dismissed[item.key] === item.dueDate) {
				hiddenCount++
				continue
			}

			const snooze = state.snoozed[item.key]
			if (snooze && snooze.dueDate === item.dueDate && today < snooze.until) {
				hiddenCount++
				continue
			}

			items.push({
				...item,
				days,
				group: days < 0 ? 'overdue' : days === 0 ? 'today' : 'upcoming',
			})
		}
	}

	items.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title))

	const bySource = {
		loan: { total: 0, overdue: 0 },
		todo: { total: 0, overdue: 0 },
		invoice: { total: 0, overdue: 0 },
	}
	for (const item of items) {
		bySource[item.source].total++
		if (item.group === 'overdue') bySource[item.source].overdue++
	}

	return {
		items,
		failed,
		hiddenCount,
		overdue: items.filter(item => item.group === 'overdue').length,
		today: items.filter(item => item.group === 'today').length,
		total: items.length,
		bySource,
	}
}
