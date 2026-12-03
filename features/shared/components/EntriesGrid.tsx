'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ArchiveIcon, SearchXIcon } from 'lucide-react'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import {
	ENTRY_TYPES,
	FormEntryType,
	GridEntriesArray,
	LoanTypeTabs,
	SharedEntryFields,
	TABS,
} from '@/constants/types'
import {
	BUDGET_STATUSES,
	EntryStatus,
	getBudgetStatus,
	getLoanStatus,
	getProgressPercent,
	LOAN_STATUSES,
	normalizeSearch,
	sortEntries,
} from '@/lib/entryStatus'
import { curencyFormatter } from '@/lib/utils'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { EntryCard } from './EntryCard'
import { EntriesTable } from './EntriesTable'
import { EntriesKpiRow, Kpi } from './EntriesKpiRow'
import {
	EntriesToolbar,
	EntriesView,
	SortKey,
	StatusFilter,
} from './EntriesToolbar'

const LOAN_SORTS: SortKey[] = ['urgency', 'due', 'recent', 'name', 'amount']
const BUDGET_SORTS: SortKey[] = ['urgency', 'recent', 'name', 'amount']

export function EntriesGrid({
	type,
	entriesData,
	selectedLoanTypeTab,
	handleSelectedLoanTypeTab,
}: {
	type: FormEntryType
	entriesData: GridEntriesArray
	selectedLoanTypeTab?: LoanTypeTabs
	handleSelectedLoanTypeTab?: (selectedTab: string) => void
}) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const locale = useLocale()

	const isBudget = type === ENTRY_TYPES.BUDGET
	const isLoan = type === ENTRY_TYPES.LOAN

	const [showArchived, setShowArchived] = useState(false)
	const [loanType, setLoanType] = useState<LoanTypeTabs>(
		selectedLoanTypeTab ?? TABS.FOR,
	)
	const [search, setSearch] = useState('')
	const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
	const [sort, setSort] = useState<SortKey>('urgency')
	// Remembered across visits; the grid renders until the stored value is read.
	const [view, setView] = useLocalStorage<EntriesView>('entriesView', 'grid')

	const handleLoanTypeChange = (selectedTab: LoanTypeTabs) => {
		setLoanType(selectedTab)
		if (handleSelectedLoanTypeTab) handleSelectedLoanTypeTab(selectedTab)
	}

	const statusOf = (entry: SharedEntryFields): EntryStatus =>
		isLoan ? getLoanStatus(entry) : getBudgetStatus(entry)

	// ── View (Active | Archived) ─────────────────────────────────────────────
	// Archiving is for loans only: every budget is active.
	const archivedCount = isLoan
		? entriesData.filter(entry => entry.isArchived).length
		: 0
	const activeCount = entriesData.length - archivedCount

	// Unarchiving the last archived card must not strand the user on an empty
	// archived view, so the view falls back to Active once nothing is archived.
	const isArchivedView = showArchived && archivedCount > 0

	// Everything below (KPIs, counts, cards) follows the current view, so archived
	// entries never count toward the active totals.
	const viewEntries = isLoan
		? entriesData.filter(entry => !!entry.isArchived === isArchivedView)
		: entriesData

	const loansForCount = isLoan
		? viewEntries.filter(entry => !entry.isAgainst).length
		: 0
	const loansAgainstCount = isLoan
		? viewEntries.filter(entry => entry.isAgainst).length
		: 0

	// The loan type segment (Receivable | Payable) scopes both KPIs and cards.
	const scopedEntries = isLoan
		? viewEntries.filter(entry =>
				loanType === TABS.AGAINST ? entry.isAgainst : !entry.isAgainst,
			)
		: viewEntries

	// ── KPIs (not affected by search / status filter) ───────────────────────
	const sum = (pick: (entry: SharedEntryFields) => number | null | undefined) =>
		scopedEntries.reduce((acc, entry) => acc + (pick(entry) ?? 0), 0)

	const money = (value: number) => curencyFormatter(value, locale)
	const archivedSuffix = isArchivedView
		? ` (${t('label_archived').toLowerCase()})`
		: ''

	const statuses = scopedEntries.map(statusOf)
	const countOf = (...wanted: EntryStatus[]) =>
		statuses.filter(status => wanted.includes(status)).length

	let kpis: Kpi[]

	if (isLoan) {
		const totalDebt = sum(entry => entry.totalDebt)
		const paid = sum(entry => entry.installmensTotal)
		const remaining = sum(entry => entry.dueAmount)
		const overdue = countOf('overdue')
		const dueSoon = countOf('dueSoon')

		kpis = [
			{
				key: 'total',
				label: t('label_kpi_total_debt') + archivedSuffix,
				value: money(totalDebt),
				hint: t('hint_loans_count', { count: scopedEntries.length }),
			},
			{
				key: 'paid',
				label: t('label_kpi_paid'),
				value: money(paid),
				hint: t('hint_percent_of_total', {
					percent: Math.round(getProgressPercent(paid, totalDebt)),
				}),
				tone: 'success',
			},
			{
				key: 'remaining',
				label: t('label_kpi_remaining'),
				value: money(remaining),
			},
			{
				key: 'attention',
				label: t('label_kpi_needs_attention'),
				value: String(overdue + dueSoon),
				hint: t('hint_attention_loans', { overdue, soon: dueSoon }),
				tone: overdue > 0 ? 'danger' : dueSoon > 0 ? 'warning' : 'default',
			},
		]
	} else {
		const totalQuota = sum(entry => entry.totalQuota)
		const used = sum(entry => entry.expensesTotal)
		const available = sum(entry => entry.availableQuota)
		const over = countOf('over')
		const warning = countOf('warning')

		kpis = [
			{
				key: 'total',
				label: t('label_kpi_total_quota') + archivedSuffix,
				value: money(totalQuota),
				hint: t('hint_budgets_count', { count: scopedEntries.length }),
			},
			{
				key: 'used',
				label: t('label_kpi_used'),
				value: money(used),
				hint: t('hint_percent_of_quota', {
					percent: Math.round(getProgressPercent(used, totalQuota)),
				}),
			},
			{
				key: 'available',
				label: t('label_kpi_available'),
				value: money(available),
				tone: available < 0 ? 'danger' : 'success',
			},
			{
				key: 'attention',
				label: t('label_kpi_needs_attention'),
				value: String(over + warning),
				hint: t('hint_attention_budgets', { over, warning }),
				tone: over > 0 ? 'danger' : warning > 0 ? 'warning' : 'default',
			},
		]
	}

	// ── Search, status filter and sort ───────────────────────────────────────
	const query = normalizeSearch(search)
	const hasActiveFilters = query !== '' || statusFilter !== 'all'

	const visibleEntries = sortEntries(
		scopedEntries.filter(
			entry =>
				(query === '' || normalizeSearch(entry.name).includes(query)) &&
				(statusFilter === 'all' || statusOf(entry) === statusFilter),
		),
		sort,
		isLoan,
	)

	const clearFilters = () => {
		setSearch('')
		setStatusFilter('all')
	}

	return (
		<div className='flex flex-col gap-4'>
			<EntriesKpiRow items={kpis} />

			<EntriesToolbar
				loanType={isLoan ? loanType : undefined}
				onLoanTypeChange={isLoan ? handleLoanTypeChange : undefined}
				loansForCount={loansForCount}
				loansAgainstCount={loansAgainstCount}
				showArchivedControl={archivedCount > 0 || isArchivedView}
				isArchivedView={isArchivedView}
				onArchivedViewChange={setShowArchived}
				activeCount={activeCount}
				archivedCount={archivedCount}
				search={search}
				onSearchChange={setSearch}
				status={statusFilter}
				onStatusChange={setStatusFilter}
				statusOptions={isLoan ? LOAN_STATUSES : BUDGET_STATUSES}
				sort={sort}
				onSortChange={setSort}
				sortOptions={isBudget ? BUDGET_SORTS : LOAN_SORTS}
				hasActiveFilters={hasActiveFilters}
				onClearFilters={clearFilters}
				resultsCount={visibleEntries.length}
				view={view}
				onViewChange={setView}
			/>

			{visibleEntries.length > 0 && view === 'list' && (
				<EntriesTable type={type} entries={visibleEntries} />
			)}

			{visibleEntries.length > 0 && view === 'grid' && (
				<div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
					{visibleEntries.map(entry => (
						<EntryCard key={entry.id} type={type} entryData={entry} />
					))}
				</div>
			)}

			{viewEntries.length === 0 && (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ArchiveIcon />
						</EmptyMedia>
						<EmptyTitle>
							{t(
								isArchivedView
									? 'title_no_archived_entries'
									: 'title_no_active_entries',
								{
									entries: common(`label_${type}`, { count: 0 }).toLowerCase(),
								},
							)}
						</EmptyTitle>
						{isArchivedView && (
							<EmptyDescription>{t('label_archived_hint')}</EmptyDescription>
						)}
					</EmptyHeader>
				</Empty>
			)}

			{viewEntries.length > 0 && visibleEntries.length === 0 && (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<SearchXIcon />
						</EmptyMedia>
						<EmptyTitle>{t('title_no_results')}</EmptyTitle>
						<EmptyDescription>{t('description_no_results')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
		</div>
	)
}
