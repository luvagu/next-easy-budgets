'use client'

import { useEffect } from 'react'
import { usePathname } from '@/i18n/navigation'
import { getSectionFromPath, LAST_SECTION_COOKIE } from '@/lib/dashboardSection'

const ONE_YEAR = 60 * 60 * 24 * 365

/**
 * Remembers the last visited section in a cookie, so `/dashboard` can send the
 * user back to it on the server (no flash of another section).
 */
export function RememberDashboardSection() {
	const pathname = usePathname()

	useEffect(() => {
		const section = getSectionFromPath(pathname)
		if (section == null) return

		document.cookie = `${LAST_SECTION_COOKIE}=${section}; path=/; max-age=${ONE_YEAR}; samesite=lax`
	}, [pathname])

	return null
}
