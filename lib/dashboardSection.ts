import { TABS } from '@/constants/types'

/** Cookie that remembers the last visited main dashboard section. */
export const LAST_SECTION_COOKIE = 'last_dashboard_section'

export const DASHBOARD_SECTIONS: string[] = [
	TABS.BUDGETS,
	TABS.LOANS,
	TABS.TODOS,
	TABS.INVENTORY,
]

/** Narrows an untrusted value (cookie, query string) to a known section. */
export function parseDashboardSection(value: string | undefined | null) {
	return value && DASHBOARD_SECTIONS.includes(value) ? value : null
}

/**
 * Section a locale-less dashboard path belongs to. The singular entry pages
 * (`/dashboard/budget/...`, `/dashboard/loan/...`) belong to their list.
 */
export function getSectionFromPath(pathname: string) {
	const segment = pathname.split('/')[2]

	if (segment === 'budget') return TABS.BUDGETS
	if (segment === 'loan') return TABS.LOANS

	return parseDashboardSection(segment)
}
