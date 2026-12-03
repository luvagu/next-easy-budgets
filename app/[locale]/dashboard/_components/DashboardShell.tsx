import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { Show, UserButton } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs/server'
import { InstallAppButton } from '@/app/[locale]/_components/InstallAppButton'
import { LocaleSwitcher } from '@/app/[locale]/_components/LocaleSwitcher'
import { ThemeToggle } from '@/app/[locale]/_components/ThemeToggle'
import { Separator } from '@/components/ui/separator'
import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
} from '@/components/ui/sidebar'
import { getReminderSources } from '@/features/reminders/db/reminders'
import { RemindersBell } from '@/features/reminders/components/RemindersBell'
import { RemindersProvider } from '@/features/reminders/components/RemindersProvider'
import { AppSidebar } from './AppSidebar'
import { RememberDashboardSection } from './RememberDashboardSection'
import { SidebarWithCounts } from './SidebarWithCounts'

/**
 * The dashboard chrome (sidebar, top bar). It reads the sidebar's cookie, which
 * is request data, so the layout renders it inside Suspense with a skeleton.
 */
export async function DashboardShell({
	children,
}: {
	children: React.ReactNode
}) {
	const t = await getTranslations('dashboard')
	// The sidebar remembers collapsed / expanded in a cookie (set by the component).
	const defaultOpen = (await cookies()).get('sidebar_state')?.value !== 'false'

	const { userId } = await auth()
	// Not awaited: the bell, strips and dots suspend on it, the page does not wait
	const sources = userId == null ? null : getReminderSources(userId)

	return (
		<RemindersProvider userId={userId} sources={sources}>
			<SidebarProvider defaultOpen={defaultOpen}>
				<RememberDashboardSection />
				<Suspense fallback={<AppSidebar counts={null} />}>
					<SidebarWithCounts />
				</Suspense>
				<SidebarInset>
					<header className='sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4'>
						<SidebarTrigger
							className='-ml-1'
							aria-label={t('label_toggle_sidebar')}
						/>
						<Separator orientation='vertical' className='mr-2 !h-4' />
						<div className='ml-auto flex items-center gap-1'>
							<InstallAppButton />
							<LocaleSwitcher />
							<RemindersBell />
							<ThemeToggle />
							<Show when='signed-in'>
								<UserButton />
							</Show>
						</div>
					</header>
					<div className='mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 sm:p-6'>
						{children}
					</div>
				</SidebarInset>
			</SidebarProvider>
		</RemindersProvider>
	)
}
