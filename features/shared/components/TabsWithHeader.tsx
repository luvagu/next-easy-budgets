'use client'

import { Fragment, ReactNode, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { PlusIcon } from 'lucide-react'
import { ENTRY_TYPES } from '@/constants/types'
import { Badge } from '@/components/ui/badge'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'

export function TabsWithHeader({
	title,
	defaultTab,
	tabsList,
	tabsContent,
	handleSelectedDashboadTab,
}: {
	title: string
	defaultTab: string
	tabsList: {
		value: string
		name: string
		badge: number
	}[]
	tabsContent: {
		value: string
		content: ReactNode
	}[]
	handleSelectedDashboadTab: (selectedTab: string) => void
}) {
	const commonT = useTranslations('common')
	const dashboardT = useTranslations('dashboard')

	const [selectedTab, setSelectedTab] = useState(defaultTab)
	const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab)

	// Sync when defaultTab changes after hydration (e.g. from localStorage).
	// Adjusting state during render avoids an extra effect-driven render.
	if (defaultTab !== prevDefaultTab) {
		setPrevDefaultTab(defaultTab)
		setSelectedTab(defaultTab)
	}

	const entry =
		selectedTab === ENTRY_TYPES.BUDGETS
			? ENTRY_TYPES.BUDGET
			: selectedTab === ENTRY_TYPES.LOANS
				? ENTRY_TYPES.LOAN
				: null

	const handleTabChange = (value: string) => {
		setSelectedTab(value)
		handleSelectedDashboadTab(value)
	}

	const selectedTabLabel = tabsList.find(t => t.value === selectedTab)

	return (
		<>
			<h1 className='text-2xl sm:text-3xl font-semibold flex items-center justify-between'>
				<span>{title}</span>
				{entry && (
					<Button className='group' size={'sm'} asChild>
						<Link href={`/dashboard/${entry}/new`}>
							<span>
								{dashboardT('label_add_entry_or_item', {
									entryOrItem: commonT(`label_${entry}`, { count: 1 }),
								})}
							</span>
							<PlusIcon className='size-4 group-hover:translate-x-1 transition-transform' />
						</Link>
					</Button>
				)}
			</h1>
			<Tabs value={selectedTab} onValueChange={handleTabChange}>
				{/* Desktop: horizontal tab bar */}
				<TabsList className='hidden sm:flex'>
					{tabsList.map(tab => (
						<Fragment key={tab.value}>
							<TabsTrigger value={tab.value}>
								{tab.name}
								<Badge
									variant={'outline'}
									className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
								>
									{tab.badge}
								</Badge>
							</TabsTrigger>
						</Fragment>
					))}
				</TabsList>

				{/* Mobile: select dropdown */}
				<div className='sm:hidden'>
					<Select value={selectedTab} onValueChange={handleTabChange}>
						<SelectTrigger className='w-full'>
							<SelectValue>
								{selectedTabLabel
									? `${selectedTabLabel.name} (${selectedTabLabel.badge})`
									: selectedTab}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{tabsList.map(tab => (
								<SelectItem key={tab.value} value={tab.value}>
									{tab.name} ({tab.badge})
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				{tabsContent.map(tab => (
					<TabsContent key={tab.value} value={tab.value}>
						{tab.content}
					</TabsContent>
				))}
			</Tabs>
		</>
	)
}
