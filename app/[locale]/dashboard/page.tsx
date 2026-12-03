import { redirect } from '@/i18n/navigation'
import { getLocale } from 'next-intl/server'
import { TABS } from '@/constants/types'

const SECTIONS: string[] = [
	TABS.BUDGETS,
	TABS.LOANS,
	TABS.TODOS,
	TABS.INVENTORY,
]

/**
 * /dashboard has no content of its own: each section has its own URL. The old
 * `?tab=` links (bookmarks, emails) land on the matching section.
 */
export default async function DashboardIndexPage({
	searchParams,
}: {
	searchParams: Promise<{ tab?: string }>
}) {
	const { tab } = await searchParams
	const locale = await getLocale()
	const section = tab && SECTIONS.includes(tab) ? tab : TABS.BUDGETS

	return redirect({ href: `/dashboard/${section}`, locale })
}
