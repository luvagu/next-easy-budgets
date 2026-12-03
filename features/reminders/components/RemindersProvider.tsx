'use client'

import {
	createContext,
	use,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from 'react'
import { useUser } from '@clerk/nextjs'
import {
	buildModel,
	capEntries,
	EMPTY_MODEL,
	EMPTY_STATE,
	parseState,
	parseStateValue,
	tomorrowDateString,
	type ReminderSettings,
	type ReminderState,
	type RemindersModel,
} from '../lib/reminders'
import { todayDateString } from '@/lib/dates'
import type { ReminderSource, ReminderSources } from '../types'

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
	/** Forgets hidden reminders whose item is gone or has a new due date. */
	prune: (known: Record<string, string>, loaded: ReminderSource[]) => void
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

/** How long to wait after the last change before saving it to the profile. */
const PUSH_DELAY_MS = 1500
/** Reload the profile (to pick up another device's changes) at most this often. */
const RELOAD_EVERY_MS = 30_000

/**
 * Snoozed / dismissed reminders and the settings. This browser's copy
 * (localStorage, one entry per user) is what the UI reads, so changes show at
 * once and work offline. The same state is kept in the Clerk profile's unsafe
 * metadata (no database change), and the copy changed last wins: a change on
 * one device reaches the others when they load or come back into view.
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

	const { user, isLoaded } = useUser()
	const userRef = useRef(user)
	const pushTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
	const pending = useRef<ReminderState | null>(null)
	useEffect(() => {
		userRef.current = user
	}, [user])

	const schedulePush = useCallback((next: ReminderState) => {
		pending.current = next
		clearTimeout(pushTimer.current)
		pushTimer.current = setTimeout(async () => {
			const current = userRef.current
			const value = pending.current
			if (!current || !value) return
			pending.current = null

			try {
				// The profile's metadata is replaced as a whole: keep the other keys
				await current.update({
					unsafeMetadata: { ...current.unsafeMetadata, reminders: value },
				})
			} catch {
				// Offline or over the size limit: the local copy is kept and the
				// next load tries again (it is the newer one)
			}
		}, PUSH_DELAY_MS)
	}, [])

	const store = useCallback(
		(next: ReminderState) => {
			window.localStorage.setItem(storageKey, JSON.stringify(next))
			window.dispatchEvent(new Event(EVENT))
		},
		[storageKey],
	)

	// Reconcile this browser's copy with the profile's: the newer one wins
	const remote = user?.unsafeMetadata?.reminders
	useEffect(() => {
		if (!isLoaded || !user) return

		try {
			const fromProfile = parseStateValue(remote)
			const local = parseState(window.localStorage.getItem(storageKey))

			if (fromProfile.updatedAt > local.updatedAt) store(fromProfile)
			else if (local.updatedAt > fromProfile.updatedAt) schedulePush(local)
		} catch {
			// Storage is blocked: nothing to reconcile
		}
	}, [isLoaded, user, remote, storageKey, store, schedulePush])

	// Coming back to the tab: fetch the profile again to see other devices' changes
	useEffect(() => {
		let last = Date.now()
		const onVisible = () => {
			if (document.visibilityState !== 'visible') return
			if (Date.now() - last < RELOAD_EVERY_MS) return
			last = Date.now()
			userRef.current?.reload().catch(() => {})
		}
		document.addEventListener('visibilitychange', onVisible)

		return () => document.removeEventListener('visibilitychange', onVisible)
	}, [])

	const write = useCallback(
		(change: (current: ReminderState) => ReminderState) => {
			try {
				const current = parseState(window.localStorage.getItem(storageKey))
				const changed = change(current)
				// Snoozes that already ended are not worth keeping
				const today = todayDateString()
				const next: ReminderState = {
					...changed,
					updatedAt: Date.now(),
					dismissed: capEntries(changed.dismissed),
					snoozed: capEntries(
						Object.fromEntries(
							Object.entries(changed.snoozed).filter(
								([, value]) => value.until > today,
							),
						),
					),
				}
				store(next)
				schedulePush(next)
			} catch {
				// Storage is blocked (private mode): the reminder simply stays
			}
		},
		[storageKey, store, schedulePush],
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
			prune: (known, loaded) => {
				const stale = (key: string, dueDate: string) =>
					loaded.includes(key.split(':')[0] as ReminderSource) &&
					known[key] !== dueDate
				const current = parseState(window.localStorage.getItem(storageKey))
				// The profile has a newer copy that is about to be adopted: leave it alone
				const profile = parseStateValue(
					userRef.current?.unsafeMetadata?.reminders,
				)
				if (profile.updatedAt > current.updatedAt) return
				const isStale = (
					entries: Record<string, { dueDate: string } | string>,
				) =>
					Object.entries(entries).some(([key, value]) =>
						stale(key, typeof value === 'string' ? value : value.dueDate),
					)
				if (!isStale(current.dismissed) && !isStale(current.snoozed)) return

				write(latest => ({
					...latest,
					dismissed: Object.fromEntries(
						Object.entries(latest.dismissed).filter(
							([key, dueDate]) => !stale(key, dueDate),
						),
					),
					snoozed: Object.fromEntries(
						Object.entries(latest.snoozed).filter(
							([key, value]) => !stale(key, value.dueDate),
						),
					),
				}))
			},
			restoreHidden: () =>
				write(current => ({ ...current, snoozed: {}, dismissed: {} })),
			updateSettings: settings =>
				write(current => ({
					...current,
					settings: { ...current.settings, ...settings },
				})),
		}),
		[state, open, tab, write, storageKey],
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
