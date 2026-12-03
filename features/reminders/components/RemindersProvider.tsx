'use client'

import {
	createContext,
	use,
	useCallback,
	useContext,
	useMemo,
	useState,
	useSyncExternalStore,
} from 'react'
import {
	buildModel,
	EMPTY_MODEL,
	EMPTY_STATE,
	parseState,
	tomorrowDateString,
	type ReminderSettings,
	type ReminderState,
	type RemindersModel,
} from '../lib/reminders'
import { todayDateString } from '@/lib/dates'
import type { ReminderSources } from '../types'

export type ReminderTab = 'all' | 'loan' | 'todo' | 'invoice'

type Controls = {
	state: ReminderState
	open: boolean
	tab: ReminderTab
	setOpen: (open: boolean) => void
	setTab: (tab: ReminderTab) => void
	/** Opens the panel on a tab (used by the in-page strips). */
	openPanel: (tab: ReminderTab) => void
	snooze: (key: string, dueDate: string) => void
	dismiss: (key: string, dueDate: string) => void
	undo: (key: string) => void
	restoreHidden: () => void
	updateSettings: (settings: Partial<ReminderSettings>) => void
}

type Provided = { controls: Controls; sources: Promise<ReminderSources> }

const RemindersContext = createContext<Provided | null>(null)

function omitKey<T>(record: Record<string, T>, key: string) {
	return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))
}

const EVENT = 'eb-reminders-change'
const noopSubscribe = () => () => {}

function subscribe(callback: () => void) {
	window.addEventListener('storage', callback)
	window.addEventListener(EVENT, callback)

	return () => {
		window.removeEventListener('storage', callback)
		window.removeEventListener(EVENT, callback)
	}
}

/**
 * Snoozed / dismissed reminders and the settings live in this browser only
 * (localStorage, one entry per user), so there is nothing to migrate or sync.
 */
export function RemindersProvider({
	userId,
	sources,
	children,
}: {
	userId: string | null
	sources: Promise<ReminderSources> | null
	children: React.ReactNode
}) {
	const storageKey = `eb:reminders:${userId}`
	const raw = useSyncExternalStore(
		subscribe,
		() => {
			try {
				return window.localStorage.getItem(storageKey)
			} catch {
				return null
			}
		},
		() => null,
	)
	const state = useMemo(() => parseState(raw), [raw])
	const [open, setOpen] = useState(false)
	const [tab, setTab] = useState<ReminderTab>('all')

	const write = useCallback(
		(change: (current: ReminderState) => ReminderState) => {
			try {
				const current = parseState(window.localStorage.getItem(storageKey))
				const next = change(current)
				// Snoozes that already ended are not worth keeping
				const today = todayDateString()
				next.snoozed = Object.fromEntries(
					Object.entries(next.snoozed).filter(
						([, value]) => value.until > today,
					),
				)
				window.localStorage.setItem(storageKey, JSON.stringify(next))
				window.dispatchEvent(new Event(EVENT))
			} catch {
				// Storage is blocked (private mode): the reminder simply stays
			}
		},
		[storageKey],
	)

	const controls = useMemo<Controls>(
		() => ({
			state,
			open,
			tab,
			setOpen,
			setTab,
			openPanel: nextTab => {
				setTab(nextTab)
				setOpen(true)
			},
			snooze: (key, dueDate) =>
				write(current => ({
					...current,
					snoozed: {
						...current.snoozed,
						[key]: { until: tomorrowDateString(), dueDate },
					},
				})),
			dismiss: (key, dueDate) =>
				write(current => ({
					...current,
					dismissed: { ...current.dismissed, [key]: dueDate },
				})),
			undo: key =>
				write(current => ({
					...current,
					snoozed: omitKey(current.snoozed, key),
					dismissed: omitKey(current.dismissed, key),
				})),
			restoreHidden: () =>
				write(current => ({ ...current, snoozed: {}, dismissed: {} })),
			updateSettings: settings =>
				write(current => ({
					...current,
					settings: { ...current.settings, ...settings },
				})),
		}),
		[state, open, tab, write],
	)

	const value = useMemo(
		() => (sources == null ? null : { controls, sources }),
		[controls, sources],
	)

	return (
		<RemindersContext.Provider value={value}>
			{children}
		</RemindersContext.Provider>
	)
}

/** Null outside the dashboard or when signed out: callers render nothing. */
export function useReminderControls() {
	return useContext(RemindersContext)?.controls ?? null
}

/**
 * The reminders for today. Suspends until the sources are loaded, so call it
 * inside a Suspense boundary. `ready` is false until the browser state is read.
 */
export function useReminders(): (RemindersModel & { ready: boolean }) | null {
	const context = useContext(RemindersContext)
	// `use` may be called conditionally
	const sources = context ? use(context.sources) : null
	// Per consumer, not shared: a boundary that streams in after the page has
	// hydrated still renders its first (server-matching) pass without the data
	const hydrated = useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	)
	const state = context?.controls.state ?? EMPTY_STATE

	return useMemo(() => {
		if (sources == null) return null
		// The user's calendar day only exists in the browser: before hydration
		// show nothing, so the server HTML and the first client render agree
		if (!hydrated) return { ...EMPTY_MODEL, ready: false }

		return { ...buildModel(sources, state, todayDateString()), ready: true }
	}, [sources, state, hydrated])
}
