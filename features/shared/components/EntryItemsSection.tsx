'use client'

import { useMemo, useState } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { PencilIcon, PlusIcon, SearchIcon, SquareCheckIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from '@/components/ui/input-group'
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { ENTRY_TYPES, FormItemType, UpdateEntryItem } from '@/constants/types'
import { Link } from '@/i18n/navigation'
import { normalizeSearch } from '@/lib/entryStatus'
import { cn, curencyFormatter } from '@/lib/utils'
import { EntryItemsListForm } from './forms/EntryItemsListForm'

type Props = {
	entryItem: FormItemType
	parentId: string
	/** Total debt (loans) or total quota (budgets). */
	total: number
	items: UpdateEntryItem['items']
	entries?: UpdateEntryItem['entries']
	/** Hide the add / edit actions (archived entries are read-only here). */
	readOnly?: boolean
}

export function EntryItemsSection({
	entryItem,
	parentId,
	total,
	items,
	entries,
	readOnly = false,
}: Props) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const forms = useTranslations('forms')
	const format = useFormatter()
	const locale = useLocale()

	const [search, setSearch] = useState('')
	const [isEditing, setIsEditing] = useState(false)

	const isInstallment = entryItem === ENTRY_TYPES.INSTALLMENT
	const itemsLabel = common(`label_${entryItem}`, { count: 2 })
	const itemsLabelLower = itemsLabel.toLowerCase()
	const money = (value: number) => curencyFormatter(value, locale)

	// Oldest first to build the running balance, shown newest first.
	const rows = useMemo(() => {
		const chronological = [...items].sort(
			(a, b) =>
				new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
		)
		const withBalance = []
		let running = 0

		for (const item of chronological) {
			running += item.amount
			withBalance.push({
				...item,
				balanceAfter: total - running,
				share: total > 0 ? (item.amount / total) * 100 : 0,
			})
		}

		return withBalance.reverse()
	}, [items, total])

	const query = normalizeSearch(search)
	const visibleRows = query
		? rows.filter(row => normalizeSearch(row.name).includes(query))
		: rows
	const visibleSum = visibleRows.reduce((sum, row) => sum + row.amount, 0)

	const addHref = `/dashboard/${isInstallment ? 'loan' : 'budget'}/${parentId}/${entryItem}/new`
	const addLabel = forms(`label_add_${isInstallment ? 'loan' : 'budget'}_item`)

	if (items.length === 0) {
		return (
			<Card className='rounded-md py-8 shadow-none'>
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<PlusIcon />
						</EmptyMedia>
						<EmptyTitle>
							{t('title_no_items', { items: itemsLabelLower })}
						</EmptyTitle>
						<EmptyDescription>
							{forms(`no_${entryItem}_items`)}
						</EmptyDescription>
					</EmptyHeader>
					{!readOnly && (
						<EmptyContent>
							<Button asChild>
								<Link href={addHref}>
									<PlusIcon aria-hidden />
									{addLabel}
								</Link>
							</Button>
						</EmptyContent>
					)}
				</Empty>
			</Card>
		)
	}

	return (
		<div className='space-y-3'>
			<div className='flex flex-wrap items-center justify-between gap-2'>
				{isEditing ? (
					<h2 className='text-lg font-semibold'>
						{t('label_edit_items', { items: itemsLabelLower })}
					</h2>
				) : (
					<InputGroup className='min-w-48 flex-1 sm:max-w-sm'>
						<InputGroupAddon>
							<SearchIcon aria-hidden />
						</InputGroupAddon>
						<InputGroupInput
							type='search'
							value={search}
							onChange={event => setSearch(event.target.value)}
							placeholder={t('placeholder_items_search', {
								items: itemsLabelLower,
							})}
							aria-label={t('label_items_search', { items: itemsLabelLower })}
							autoComplete='off'
						/>
					</InputGroup>
				)}
				{!readOnly && (
					<Button
						variant='outline'
						size='sm'
						aria-pressed={isEditing}
						onClick={() => setIsEditing(editing => !editing)}
					>
						{isEditing ? (
							<SquareCheckIcon aria-hidden />
						) : (
							<PencilIcon aria-hidden />
						)}
						{isEditing
							? t('label_done_editing')
							: t('label_edit_items', { items: itemsLabelLower })}
					</Button>
				)}
			</div>

			{isEditing ? (
				<EntryItemsListForm
					entryItem={entryItem}
					parentId={parentId}
					items={items}
					entries={entries}
				/>
			) : (
				<Card className='overflow-hidden rounded-md p-0 shadow-none'>
					<Table>
						<TableCaption className='sr-only'>
							{t('label_items_list', { items: itemsLabel })}
						</TableCaption>
						<TableHeader>
							<TableRow>
								<TableHead>{t('col_date')}</TableHead>
								<TableHead>{t('col_name')}</TableHead>
								<TableHead className='text-right'>{t('col_amount')}</TableHead>
								<TableHead className='hidden text-right sm:table-cell'>
									{t(
										isInstallment ? 'col_balance_after' : 'col_share_of_quota',
									)}
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{visibleRows.length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={4}
										className='h-24 text-center text-muted-foreground'
									>
										{t('title_no_matching_items', { items: itemsLabelLower })}
									</TableCell>
								</TableRow>
							) : (
								visibleRows.map(row => (
									<TableRow key={row.id}>
										<TableCell className='whitespace-nowrap text-muted-foreground'>
											{format.dateTime(new Date(row.createdAt), {
												year: 'numeric',
												month: 'short',
												day: 'numeric',
											})}
										</TableCell>
										<TableCell className='max-w-48 truncate font-medium'>
											{row.name}
										</TableCell>
										<TableCell className='text-right tabular-nums'>
											{money(row.amount)}
										</TableCell>
										<TableCell
											className={cn(
												'hidden text-right text-muted-foreground tabular-nums sm:table-cell',
											)}
										>
											{isInstallment
												? money(row.balanceAfter)
												: `${Math.round(row.share)}%`}
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
						<TableFooter>
							<TableRow>
								<TableCell colSpan={2}>{t('label_items_total')}</TableCell>
								<TableCell className='text-right tabular-nums'>
									{money(visibleSum)}
								</TableCell>
								<TableCell className='hidden sm:table-cell' />
							</TableRow>
						</TableFooter>
					</Table>
				</Card>
			)}
		</div>
	)
}
