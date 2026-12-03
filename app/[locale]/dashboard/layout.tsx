import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { DashboardShell } from './_components/DashboardShell'
import { DashboardShellSkeleton } from './_components/DashboardShellSkeleton'

// dynamic metadata
export async function generateMetadata() {
	const t = await getTranslations('metadata')

	return {
		title: t('meta_dashboard_title'),
	}
}

export default function DashboardLayout({
	children,
}: LayoutProps<'/[locale]/dashboard'>) {
	// The chrome reads the sidebar cookie (request data): stream it in
	return (
		<Suspense fallback={<DashboardShellSkeleton />}>
			<DashboardShell>{children}</DashboardShell>
		</Suspense>
	)
}
