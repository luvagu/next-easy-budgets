import { cookies } from 'next/headers'
import { redirect } from '@/i18n/navigation'
import { getLocale } from 'next-intl/server'
import { TABS } from '@/constants/types'
import {
	LAST_SECTION_COOKIE,
	parseDashboardSection,
} from '@/lib/dashboardSection'

// Only redirects, so there is no UI to navigate to instantly
export const instant = false

/**
 * /dashboard has no content of its own: each section has its own URL. The old
 * `?tab=` links (bookmarks, emails) land on the matching section; otherwise the
 * user returns to the section they visited last (Budgets on a first visit).
 */
export default async function DashboardIndexPage({
	searchParams,
}: {
	searchParams: Promise<{ tab?: string }>
}) {
	const { tab } = await searchParams
	const locale = await getLocale()
	const remembered = (await cookies()).get(LAST_SECTION_COOKIE)?.value

	const section =
		parseDashboardSection(tab) ??
		parseDashboardSection(remembered) ??
		TABS.BUDGETS

	return redirect({ href: `/dashboard/${section}`, locale })
}
