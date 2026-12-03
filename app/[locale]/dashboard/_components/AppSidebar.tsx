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

export type SidebarCounts = {
	budgets: number
	loans: number
	todos: number
	inventory: number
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
		},
		{
			key: TABS.LOANS,
			label: common('label_loan', { count: 0 }),
			icon: HandCoinsIcon,
			matches: ['/dashboard/loans', '/dashboard/loan/'],
			count: counts?.loans,
		},
		{
			key: TABS.TODOS,
			label: common('label_todos'),
			icon: ListChecksIcon,
			matches: ['/dashboard/todos'],
			count: counts?.todos,
		},
		{
			key: TABS.INVENTORY,
			label: common('label_inventory'),
			icon: PackageIcon,
			matches: ['/dashboard/inventory'],
			count: counts?.inventory,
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
											tooltip={item.label}
										>
											<Link
												href={`/dashboard/${item.key}`}
												aria-current={isActive ? 'page' : undefined}
											>
												<item.icon aria-hidden />
												<span>{item.label}</span>
											</Link>
										</SidebarMenuButton>
										{item.count != null && (
											<SidebarMenuBadge>{item.count}</SidebarMenuBadge>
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
