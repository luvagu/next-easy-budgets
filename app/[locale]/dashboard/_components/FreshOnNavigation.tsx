'use client'

import { Fragment } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Cache Components keeps a page you navigated away from mounted (React
 * `<Activity>`), so its form inputs, filters and open dialogs would still be
 * there on return. This remounts the page content on every fresh navigation
 * (link click, router.push) so each visit starts clean, while browser
 * back / forward still restores the previous state.
 */
export function FreshOnNavigation({ children }: { children: React.ReactNode }) {
	const { bfcacheId } = useRouter()

	return <Fragment key={bfcacheId}>{children}</Fragment>
}
