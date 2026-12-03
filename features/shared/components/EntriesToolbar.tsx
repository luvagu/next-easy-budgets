'use client'

import { useId, useState } from 'react'
import {
	ArchiveIcon,
	BanknoteArrowDown,
	HandCoinsIcon,
	LayoutGridIcon,
	ListIcon,
	SearchIcon,
	SlidersHorizontalIcon,
	XIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from '@/components/ui/input-group'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import { LoanTypeTabs, TABS } from '@/constants/types'
import { EntryStatus } from '@/lib/entryStatus'
import { cn } from '@/lib/utils'
import { SegmentedControl } from './SegmentedControl'

export type StatusFilter = 'all' | EntryStatus
export type EntriesView = 'grid' | 'list'
export type SortKey = 'urgency' | 'recent' | 'name' | 'amount' | 'due'

const STATUS_LABEL_KEYS = {
	paid: 'status_paid',
	healthy: 'status_healthy',
	overdue: 'status_overdue',
	over: 'status_over',
	dueSoon: 'status_due_soon',
	warning: 'status_warning',
	inProgress: 'status_in_progress',
	notStarted: 'status_not_started',
} as const satisfies Record<EntryStatus, string>

const SORT_LABEL_KEYS = {
	urgency: 'sort_urgency',
	recent: 'sort_recent',
	name: 'sort_name',
	amount: 'sort_amount',
	due: 'sort_due',
} as const satisfies Record<SortKey, string>

export function EntriesToolbar({
	loanType,
	onLoanTypeChange,
	loansForCount,
	loansAgainstCount,
	showArchivedControl,
	isArchivedView,
	onArchivedViewChange,
	activeCount,
	archivedCount,
	search,
	onSearchChange,
	status,
	onStatusChange,
	statusOptions,
	sort,
	onSortChange,
	sortOptions,
	hasActiveFilters,
	onClearFilters,
	resultsCount,
	view,
	onViewChange,
}: {
	/** Present only for loans. */
	loanType?: LoanTypeTabs
	onLoanTypeChange?: (value: LoanTypeTabs) => void
	loansForCount?: number
	loansAgainstCount?: number
	showArchivedControl: boolean
	isArchivedView: boolean
	onArchivedViewChange: (archived: boolean) => void
	activeCount: number
	archivedCount: number
	search: string
	onSearchChange: (value: string) => void
	status: StatusFilter
	onStatusChange: (value: StatusFilter) => void
	statusOptions: EntryStatus[]
	sort: SortKey
	onSortChange: (value: SortKey) => void
	sortOptions: SortKey[]
	hasActiveFilters: boolean
	onClearFilters: () => void
	resultsCount: number
	view: EntriesView
	onViewChange: (value: EntriesView) => void
}) {
	const t = useTranslations('dashboard')
	const searchId = useId()
	const filtersId = useId()
	// Below `sm` the status / sort selects collapse behind a button.
	const [filtersOpen, setFiltersOpen] = useState(false)

	return (
		<div className='flex flex-col gap-3'>
			{(loanType || showArchivedControl) && (
				<div className='flex flex-wrap items-center gap-2'>
					{loanType && onLoanTypeChange && (
						<SegmentedControl
							label={t('label_loan_type')}
							value={loanType}
							onChange={onLoanTypeChange}
							options={[
								{
									value: TABS.FOR,
									label: t('label_loan_tab_for'),
									icon: <HandCoinsIcon aria-hidden />,
									count: loansForCount,
								},
								{
									value: TABS.AGAINST,
									label: t('label_loan_tab_against'),
									icon: <BanknoteArrowDown aria-hidden />,
									count: loansAgainstCount,
								},
							]}
						/>
					)}
					{showArchivedControl && (
						<SegmentedControl
							className='sm:ml-auto'
							label={t('label_entries_view')}
							value={isArchivedView ? 'archived' : 'active'}
							onChange={value => onArchivedViewChange(value === 'archived')}
							options={[
								{
									value: 'active',
									label: t('label_active'),
									count: activeCount,
								},
								{
									value: 'archived',
									label: t('label_archived'),
									icon: <ArchiveIcon aria-hidden />,
									count: archivedCount,
								},
							]}
						/>
					)}
				</div>
			)}

			<div
				role='search'
				aria-label={t('label_filters')}
				className='flex flex-wrap items-center gap-2'
			>
				<InputGroup className='min-w-48 flex-1 sm:max-w-sm'>
					<InputGroupAddon>
						<SearchIcon aria-hidden />
					</InputGroupAddon>
					<InputGroupInput
						id={searchId}
						type='search'
						value={search}
						onChange={event => onSearchChange(event.target.value)}
						placeholder={t('placeholder_search')}
						aria-label={t('label_search')}
						autoComplete='off'
					/>
				</InputGroup>

				<Button
					type='button'
					variant='outline'
					className='sm:hidden'
					aria-expanded={filtersOpen}
					aria-controls={filtersId}
					onClick={() => setFiltersOpen(open => !open)}
				>
					<SlidersHorizontalIcon aria-hidden />
					{t('label_filters')}
					{(status !== 'all' || sort !== 'urgency') && (
						<span aria-hidden className='size-2 rounded-full bg-primary' />
					)}
				</Button>

				<div
					id={filtersId}
					className={cn(
						'w-full flex-wrap items-center gap-2 sm:flex sm:w-auto',
						filtersOpen ? 'flex' : 'hidden',
					)}
				>
					<Select
						value={status}
						onValueChange={value => onStatusChange(value as StatusFilter)}
					>
						<SelectTrigger
							aria-label={t('label_status_filter')}
							className='w-44'
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>{t('label_status_all')}</SelectItem>
							{statusOptions.map(option => (
								<SelectItem key={option} value={option}>
									{t(STATUS_LABEL_KEYS[option])}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<Select
						value={sort}
						onValueChange={value => onSortChange(value as SortKey)}
					>
						<SelectTrigger aria-label={t('label_sort')} className='w-56'>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{sortOptions.map(option => (
								<SelectItem key={option} value={option}>
									{t(SORT_LABEL_KEYS[option])}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				{hasActiveFilters && (
					<Button variant='ghost' size='sm' onClick={onClearFilters}>
						<XIcon aria-hidden />
						{t('label_clear_filters')}
					</Button>
				)}

				<SegmentedControl
					className='ml-auto'
					label={t('label_view_mode')}
					value={view}
					onChange={onViewChange}
					options={[
						{
							value: 'grid',
							label: t('label_view_grid'),
							icon: <LayoutGridIcon aria-hidden />,
							hideLabel: true,
						},
						{
							value: 'list',
							label: t('label_view_list'),
							icon: <ListIcon aria-hidden />,
							hideLabel: true,
						},
					]}
				/>

				{/* Announces the filtered count to screen readers. */}
				<p className='sr-only' role='status' aria-live='polite'>
					{t('label_results_count', { count: resultsCount })}
				</p>
			</div>
		</div>
	)
}
