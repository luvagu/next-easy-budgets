'use client'

import {
	HandCoinsIcon,
	ListChecksIcon,
	PackageIcon,
	WalletIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import {
	Sidebar,
	SidebarContent,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
} from '@/components/ui/sidebar'
import { TABS } from '@/constants/types'
import { ReminderDot } from '@/features/reminders/components/ReminderDot'
import type { ReminderSource } from '@/features/reminders/types'

export type SidebarCounts = {
	budgets: number
	loans: number
	todos: number
	inventory: number
}

/** Keeps the badge narrow: 100 or more shows as 99+. */
function formatCount(count: number) {
	return count > 99 ? '99+' : String(count)
}

export function AppSidebar({ counts }: { counts: SidebarCounts | null }) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const navbar = useTranslations('navbar')
	const pathname = usePathname()

	const items = [
		{
			key: TABS.BUDGETS,
			label: common('label_budget', { count: 0 }),
			icon: WalletIcon,
			// The singular entry pages (/dashboard/budget/...) belong to this section.
			matches: ['/dashboard/budgets', '/dashboard/budget/'],
			count: counts?.budgets,
			reminders: undefined as ReminderSource | undefined,
		},
		{
			key: TABS.LOANS,
			label: common('label_loan', { count: 0 }),
			icon: HandCoinsIcon,
			matches: ['/dashboard/loans', '/dashboard/loan/'],
			count: counts?.loans,
			reminders: 'loan' as ReminderSource | undefined,
		},
		{
			key: TABS.TODOS,
			label: common('label_todos'),
			icon: ListChecksIcon,
			matches: ['/dashboard/todos'],
			count: counts?.todos,
			reminders: 'todo' as ReminderSource | undefined,
		},
		{
			key: TABS.INVENTORY,
			label: common('label_inventory'),
			icon: PackageIcon,
			matches: ['/dashboard/inventory'],
			count: counts?.inventory,
			// Credit invoices that are due
			reminders: 'invoice' as ReminderSource | undefined,
		},
	]

	return (
		<Sidebar collapsible='icon'>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size='lg'
							asChild
							tooltip={navbar('navbar_logo_guest')}
						>
							<Link href='/dashboard'>
								<HandCoinsIcon className='!size-6' />
								<span className='text-base font-semibold'>
									{navbar('navbar_logo_guest')}
								</span>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupLabel>{t('nav_label')}</SidebarGroupLabel>
					<SidebarGroupContent>
						<SidebarMenu aria-label={t('nav_label')}>
							{items.map(item => {
								const isActive = item.matches.some(match =>
									pathname.startsWith(match),
								)

								return (
									<SidebarMenuItem key={item.key}>
										<SidebarMenuButton
											asChild
											isActive={isActive}
											tooltip={
												item.count != null
													? `${item.label} · ${item.count}`
													: item.label
											}
										>
											<Link
												href={`/dashboard/${item.key}`}
												aria-current={isActive ? 'page' : undefined}
												// The visible badge is decorative; the name carries the count
												aria-label={
													item.count != null
														? `${item.label}, ${t('label_nav_count', { count: item.count })}`
														: undefined
												}
											>
												<item.icon aria-hidden />
												<span>{item.label}</span>
											</Link>
										</SidebarMenuButton>
										{item.reminders && <ReminderDot source={item.reminders} />}
										{item.count != null && (
											<SidebarMenuBadge
												aria-hidden
												// Nothing to show on the collapsed icon when the section is empty
												className={
													item.count === 0
														? 'group-data-[collapsible=icon]:hidden'
														: undefined
												}
											>
												{formatCount(item.count)}
											</SidebarMenuBadge>
										)}
									</SidebarMenuItem>
								)
							})}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarRail
				aria-label={t('label_toggle_sidebar')}
				title={t('label_toggle_sidebar')}
			/>
		</Sidebar>
	)
}
