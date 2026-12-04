'use client'

import { useMemo, useState, useTransition, type KeyboardEvent } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import {
	ArchiveIcon,
	CheckIcon,
	FolderInputIcon,
	PencilIcon,
	PlusIcon,
	SearchIcon,
	Trash2Icon,
	XIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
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
import {
	deleteExpenses,
	updateBudgetExpenses,
} from '@/features/budgets/actions/budgets'
import {
	deleteInstallments,
	setInstallmentPaid,
	updateLoanInstallments,
} from '@/features/loans/actions/loans'
import { getEntryItemsSchema } from '@/features/shared/schemas/entries'
import { Link } from '@/i18n/navigation'
import {
	daysBetweenDateStrings,
	parseDateString,
	toDateString,
	todayDateString,
} from '@/lib/dates'
import { normalizeSearch, STATUS_STYLES } from '@/lib/entryStatus'
import { cn, curencyFormatter } from '@/lib/utils'
import { useAddItem } from './AddItemSheet'
import { paidTiming } from './paidTiming'
import { CurrencyField } from './forms/CurrencyField'
import { MoveEntryItems } from './forms/MoveEntryItems'
import { UnsavedChangesGuard } from './UnsavedChangesGuard'

type Props = {
	entryItem: FormItemType
	parentId: string
	/** Total debt (loans) or total quota (budgets). */
	total: number
	items: UpdateEntryItem['items']
	entries?: UpdateEntryItem['entries']
	/** Archived entries cannot be changed from here. */
	readOnly?: boolean
}

type Draft = {
	id: string
	name: string
	amount: number
	/** Rows of an amortization table only. */
	dueDate?: string
	paidOn?: string
}

type DraftErrors = {
	name?: string
	amount?: string
	dueDate?: string
	paidOn?: string
}

export function EntryItemsSection({
	entryItem,
	parentId,
	total,
	items,
	entries = [],
	readOnly = false,
}: Props) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const forms = useTranslations('forms')
	const alerts = useTranslations('alert_dialogs')
	const format = useFormatter()
	const locale = useLocale()
	const addItem = useAddItem()

	const [search, setSearch] = useState('')
	const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
	const [draft, setDraft] = useState<Draft | null>(null)
	const [draftErrors, setDraftErrors] = useState<DraftErrors>({})
	const [deleteIds, setDeleteIds] = useState<string[] | null>(null)
	const [moveOpen, setMoveOpen] = useState(false)
	const [isPending, startTransition] = useTransition()

	const isInstallment = entryItem === ENTRY_TYPES.INSTALLMENT
	const entryType = isInstallment ? ENTRY_TYPES.LOAN : ENTRY_TYPES.BUDGET
	const itemsLabel = common(`label_${entryItem}`, { count: 2 })
	const itemsLabelLower = itemsLabel.toLowerCase()
	const money = (value: number) => curencyFormatter(value, locale)
	// A calendar date (`YYYY-MM-DD`) or a timestamp
	const dateText = (value: string | Date) =>
		format.dateTime(
			typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
				? parseDateString(value)
				: new Date(value),
			{ year: 'numeric', month: 'short', day: 'numeric' },
		)

	// Installments of a loan with an amortization table carry a due date and a
	// paid state; payments made outside the table (extra) have neither.
	const hasTable = isInstallment && items.some(item => item.dueDate != null)
	const today = todayDateString()

	// Oldest first to build the running balance, shown newest first. A table
	// is shown in schedule order instead.
	const rows = useMemo(() => {
		const dateOf = (item: (typeof items)[number]) =>
			item.dueDate ?? toDateString(new Date(item.createdAt))
		const chronological = [...items].sort((a, b) =>
			hasTable
				? dateOf(a).localeCompare(dateOf(b)) ||
					new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
				: new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
		)
		const withBalance = []
		let running = 0

		for (const item of chronological) {
			running += item.amount
			withBalance.push({
				...item,
				// A table's projection never goes below zero (extra payments can overpay it)
				balanceAfter: hasTable ? Math.max(total - running, 0) : total - running,
				share: total > 0 ? (item.amount / total) * 100 : 0,
			})
		}

		return hasTable ? withBalance : withBalance.reverse()
	}, [items, total, hasTable])

	const query = normalizeSearch(search)
	const visibleRows = query
		? rows.filter(row => normalizeSearch(row.name).includes(query))
		: rows
	// A table lists rows that are not paid yet: the footer adds up what is paid.
	const visibleSum = visibleRows.reduce(
		(sum, row) => sum + (hasTable && row.isPaid === false ? 0 : row.amount),
		0,
	)

	// Selection can outlive a row (deleted, moved): only count rows still there.
	const selectedIds = rows
		.filter(row => selected.has(row.id))
		.map(row => row.id)
	const visibleSelectedCount = visibleRows.filter(row =>
		selected.has(row.id),
	).length
	const allVisibleSelected =
		visibleRows.length > 0 && visibleSelectedCount === visibleRows.length

	const original = draft ? items.find(item => item.id === draft.id) : undefined
	const isDraftDirty =
		draft != null &&
		original != null &&
		(draft.name !== original.name ||
			draft.amount !== original.amount ||
			draft.dueDate !== (original.dueDate ?? undefined) ||
			draft.paidOn !== (original.paidOn ?? undefined))

	const addLabel = forms(`label_add_${entryType}_item`)
	const addHref = `/dashboard/${entryType}/${parentId}/${entryItem}/new`

	const toggleRow = (id: string, checked: boolean) =>
		setSelected(current => {
			const next = new Set(current)
			if (checked) next.add(id)
			else next.delete(id)
			return next
		})

	const toggleAllVisible = (checked: boolean) =>
		setSelected(current => {
			const next = new Set(current)
			for (const row of visibleRows) {
				if (checked) next.add(row.id)
				else next.delete(row.id)
			}
			return next
		})

	const startEdit = (row: (typeof items)[number]) => {
		setDraft({
			id: row.id,
			name: row.name,
			amount: row.amount,
			dueDate: row.dueDate ?? undefined,
			paidOn: row.paidOn ?? undefined,
		})
		setDraftErrors({})
	}

	const cancelEdit = () => {
		setDraft(null)
		setDraftErrors({})
	}

	const saveEdit = () => {
		if (draft == null) return

		// Dates only belong to the rows of an amortization table
		const isScheduledRow = original?.dueDate != null
		const isPaidRow = original?.isPaid !== false
		const parsed = getEntryItemsSchema(forms('required')).safeParse({
			items: [
				{
					id: draft.id,
					name: draft.name,
					amount: draft.amount,
					...(isScheduledRow && {
						dueDate: draft.dueDate || undefined,
						paidOn: isPaidRow ? draft.paidOn || null : null,
					}),
				},
			],
		})
		const errors: DraftErrors = {}

		if (!parsed.success) {
			for (const issue of parsed.error.issues) {
				const field = issue.path[2]
				if (
					(field === 'name' || field === 'amount' || field === 'dueDate') &&
					!errors[field]
				) {
					errors[field] = issue.message
				}
			}
		}

		if (isScheduledRow && !draft.dueDate) {
			errors.dueDate = forms('error_due_date_required')
		}

		if (isScheduledRow && isPaidRow && draft.paidOn && draft.paidOn > today) {
			errors.paidOn = forms('error_paid_on_future')
		}

		if (!parsed.success || Object.keys(errors).length > 0) {
			setDraftErrors(errors)
			// Once the errors are rendered, put focus on the first invalid field.
			requestAnimationFrame(() =>
				document
					.querySelector<HTMLInputElement>('tbody input[aria-invalid="true"]')
					?.focus(),
			)
			return
		}

		startTransition(async () => {
			const action = isInstallment
				? updateLoanInstallments
				: updateBudgetExpenses
			const response = await action(parentId, parsed.data)

			if (response?.error) {
				toast.error(response.message)
				return
			}

			toast.success(response?.message)
			cancelEdit()
		})
	}

	// Enter saves, Escape cancels; only from the fields, not from the buttons.
	const onEditKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
		if (!(event.target instanceof HTMLInputElement)) return
		if (event.key === 'Enter') saveEdit()
		if (event.key === 'Escape') cancelEdit()
	}

	const togglePaid = (id: string, isPaid: boolean) =>
		startTransition(async () => {
			const response = await setInstallmentPaid({
				id,
				parentId,
				isPaid,
				...(isPaid && { paidOn: todayDateString() }),
			})

			if (response.error) toast.error(response.message)
			else toast.success(response.message)
		})

	const confirmDelete = () => {
		if (deleteIds == null) return
		const ids = deleteIds

		startTransition(async () => {
			const action = isInstallment ? deleteInstallments : deleteExpenses
			const response = await action({ ids, parentId })

			if (response.error) {
				toast.error(response.message)
			} else {
				toast.success(response.message)
				setSelected(current => {
					const next = new Set(current)
					for (const id of ids) next.delete(id)
					return next
				})
				if (draft != null && ids.includes(draft.id)) cancelEdit()
			}

			setDeleteIds(null)
		})
	}

	const addButton = addItem ? (
		<Button onClick={addItem.openAddItem}>
			<PlusIcon aria-hidden />
			{addLabel}
		</Button>
	) : (
		<Button asChild>
			<Link href={addHref}>
				<PlusIcon aria-hidden />
				{addLabel}
			</Link>
		</Button>
	)

	if (items.length === 0) {
		return (
			<div className='space-y-3'>
				{readOnly && <ArchivedNote />}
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
						{!readOnly && <EmptyContent>{addButton}</EmptyContent>}
					</Empty>
				</Card>
			</div>
		)
	}

	const columnCount = (readOnly ? 4 : 6) + (hasTable ? 1 : 0)

	return (
		<div className='space-y-3'>
			{readOnly && <ArchivedNote />}

			<div className='flex flex-wrap items-center justify-between gap-2'>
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
				{!readOnly && selectedIds.length === 0 && (
					<Button
						variant='outline'
						size='sm'
						className='hidden sm:inline-flex'
						onClick={addItem?.openAddItem}
					>
						<PlusIcon aria-hidden />
						{addLabel}
					</Button>
				)}
			</div>

			{!readOnly && selectedIds.length > 0 && (
				<div
					role='region'
					aria-label={t('label_n_selected', { count: selectedIds.length })}
					className='flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 p-2'
				>
					<p className='mr-auto px-1 text-sm font-medium' aria-live='polite'>
						{t('label_n_selected', { count: selectedIds.length })}
					</p>
					{!isInstallment && entries.length > 0 && (
						<Button
							variant='outline'
							size='sm'
							onClick={() => setMoveOpen(true)}
						>
							<FolderInputIcon aria-hidden />
							{t('label_move')}
						</Button>
					)}
					<Button
						variant='outline'
						size='sm'
						className='text-destructive'
						onClick={() => setDeleteIds(selectedIds)}
					>
						<Trash2Icon aria-hidden />
						{t('label_delete')}
					</Button>
					<Button
						variant='ghost'
						size='sm'
						onClick={() => setSelected(new Set())}
					>
						<XIcon aria-hidden />
						{t('label_clear_selection')}
					</Button>
				</div>
			)}

			<Card className='overflow-hidden rounded-md p-0 shadow-none'>
				<Table>
					<TableCaption className='sr-only'>
						{t('label_items_list', { items: itemsLabel })}
					</TableCaption>
					<TableHeader>
						<TableRow>
							{!readOnly && (
								<TableHead className='w-10'>
									<Checkbox
										checked={
											allVisibleSelected
												? true
												: visibleSelectedCount > 0
													? 'indeterminate'
													: false
										}
										onCheckedChange={checked =>
											toggleAllVisible(checked === true)
										}
										aria-label={t('label_select_all_rows')}
									/>
								</TableHead>
							)}
							<TableHead>{t('col_date')}</TableHead>
							<TableHead>{t('col_name')}</TableHead>
							<TableHead className='text-right'>{t('col_amount')}</TableHead>
							{hasTable && <TableHead>{t('col_paid_on')}</TableHead>}
							{hasTable && <TableHead>{t('col_status')}</TableHead>}
							<TableHead className='hidden text-right sm:table-cell'>
								{t(isInstallment ? 'col_balance_after' : 'col_share_of_quota')}
							</TableHead>
							{!readOnly && (
								<TableHead className='w-24 text-right'>
									<span className='sr-only'>{t('col_actions')}</span>
								</TableHead>
							)}
						</TableRow>
					</TableHeader>
					<TableBody>
						{visibleRows.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={columnCount}
									className='h-24 text-center text-muted-foreground'
								>
									{t('title_no_matching_items', { items: itemsLabelLower })}
								</TableCell>
							</TableRow>
						) : (
							visibleRows.map(row => {
								const isEditing = draft?.id === row.id

								return (
									<TableRow
										key={row.id}
										data-state={selected.has(row.id) ? 'selected' : undefined}
										onKeyDown={isEditing ? onEditKeyDown : undefined}
									>
										{!readOnly && (
											<TableCell>
												<Checkbox
													checked={selected.has(row.id)}
													onCheckedChange={checked =>
														toggleRow(row.id, checked === true)
													}
													aria-label={t('label_select_row', { name: row.name })}
												/>
											</TableCell>
										)}
										<TableCell
											className={cn(
												'whitespace-nowrap text-muted-foreground',
												isEditing &&
													draft &&
													row.dueDate != null &&
													'align-top',
											)}
										>
											{isEditing && draft && row.dueDate != null ? (
												<DateCellInput
													value={draft.dueDate ?? ''}
													onChange={dueDate =>
														setDraft({
															...draft,
															dueDate: dueDate || undefined,
														})
													}
													label={t('col_due_date')}
													error={draftErrors.dueDate}
													errorId='item-edit-due-date-error'
												/>
											) : (
												<>
													{dateText(row.dueDate ?? row.createdAt)}
													{row.originalDueDate != null &&
														row.dueDate != null &&
														row.originalDueDate !== row.dueDate && (
															<span className='block text-xs'>
																<Badge
																	variant='outline'
																	className='mr-1 px-1.5 py-0 text-[10px]'
																>
																	{t('label_due_date_edited')}
																</Badge>{' '}
																{t('label_due_date_was', {
																	date: dateText(row.originalDueDate),
																})}
															</span>
														)}
												</>
											)}
										</TableCell>
										{isEditing && draft ? (
											<>
												<TableCell className='min-w-36 align-top'>
													<Input
														value={draft.name}
														onChange={event =>
															setDraft({ ...draft, name: event.target.value })
														}
														aria-label={forms('label_name')}
														aria-invalid={draftErrors.name != null}
														aria-describedby={
															draftErrors.name
																? 'item-edit-name-error'
																: undefined
														}
														autoComplete='off'
														autoFocus
													/>
													{draftErrors.name && (
														<p
															id='item-edit-name-error'
															className='mt-1 text-xs text-destructive'
														>
															{draftErrors.name}
														</p>
													)}
												</TableCell>
												<TableCell className='min-w-32 align-top'>
													<CurrencyField
														value={draft.amount}
														onChange={amount => setDraft({ ...draft, amount })}
														aria-label={forms(`label_${entryItem}_amount`)}
														aria-invalid={draftErrors.amount != null}
														aria-describedby={
															draftErrors.amount
																? 'item-edit-amount-error'
																: undefined
														}
													/>
													{draftErrors.amount && (
														<p
															id='item-edit-amount-error'
															className='mt-1 text-xs text-destructive'
														>
															{draftErrors.amount}
														</p>
													)}
												</TableCell>
												{hasTable && (
													<TableCell className='align-top'>
														{row.dueDate != null && row.isPaid !== false ? (
															<DateCellInput
																value={draft.paidOn ?? ''}
																max={today}
																onChange={paidOn =>
																	setDraft({
																		...draft,
																		paidOn: paidOn || undefined,
																	})
																}
																label={t('col_paid_on')}
																error={draftErrors.paidOn}
																errorId='item-edit-paid-on-error'
															/>
														) : (
															<span className='text-muted-foreground'>—</span>
														)}
													</TableCell>
												)}
												{hasTable && <TableCell />}
												<TableCell className='hidden sm:table-cell' />
												<TableCell className='text-right align-top'>
													<div className='flex justify-end gap-1'>
														<Button
															size='icon'
															className='size-8'
															disabled={isPending || !isDraftDirty}
															onClick={saveEdit}
														>
															{isPending ? (
																<Spinner aria-hidden />
															) : (
																<CheckIcon aria-hidden />
															)}
															<span className='sr-only'>{t('label_save')}</span>
														</Button>
														<Button
															size='icon'
															variant='ghost'
															className='size-8'
															disabled={isPending}
															onClick={cancelEdit}
														>
															<XIcon aria-hidden />
															<span className='sr-only'>
																{common('label_cancel')}
															</span>
														</Button>
													</div>
												</TableCell>
											</>
										) : (
											<>
												<TableCell className='max-w-48 truncate font-medium'>
													{row.name}
												</TableCell>
												<TableCell className='text-right tabular-nums'>
													{money(row.amount)}
												</TableCell>
												{hasTable && (
													<TableCell className='whitespace-nowrap text-muted-foreground'>
														{row.dueDate != null &&
														row.isPaid !== false &&
														row.paidOn
															? dateText(row.paidOn)
															: '—'}
													</TableCell>
												)}
												{hasTable && (
													<TableCell>
														<RowStatus
															row={row}
															today={today}
															readOnly={readOnly || isPending}
															onTogglePaid={togglePaid}
														/>
													</TableCell>
												)}
												<TableCell className='hidden text-right text-muted-foreground tabular-nums sm:table-cell'>
													{isInstallment
														? money(row.balanceAfter)
														: `${Math.round(row.share)}%`}
												</TableCell>
												{!readOnly && (
													<TableCell className='text-right'>
														<div className='flex justify-end gap-1'>
															<Button
																size='icon'
																variant='ghost'
																className='size-8'
																disabled={draft != null}
																onClick={() => startEdit(row)}
															>
																<PencilIcon aria-hidden />
																<span className='sr-only'>
																	{t('label_edit_row', { name: row.name })}
																</span>
															</Button>
															<Button
																size='icon'
																variant='ghost'
																className='size-8 text-destructive hover:text-destructive'
																onClick={() => setDeleteIds([row.id])}
															>
																<Trash2Icon aria-hidden />
																<span className='sr-only'>
																	{t('label_delete_row', { name: row.name })}
																</span>
															</Button>
														</div>
													</TableCell>
												)}
											</>
										)}
									</TableRow>
								)
							})
						)}
					</TableBody>
					<TableFooter>
						<TableRow>
							<TableCell colSpan={readOnly ? 2 : 3}>
								{hasTable ? t('label_kpi_paid') : t('label_items_total')}
							</TableCell>
							<TableCell className='text-right tabular-nums'>
								{money(visibleSum)}
							</TableCell>
							{hasTable && <TableCell colSpan={2} />}
							<TableCell
								colSpan={readOnly ? 1 : 2}
								className='hidden sm:table-cell'
							/>
						</TableRow>
					</TableFooter>
				</Table>
			</Card>

			<UnsavedChangesGuard when={isDraftDirty && !isPending} />

			<AlertDialog
				open={deleteIds != null}
				onOpenChange={open => {
					if (!open && !isPending) setDeleteIds(null)
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{alerts('alert_delete_title')}</AlertDialogTitle>
						<AlertDialogDescription>
							{alerts('alert_delete_description_items', {
								count: deleteIds?.length ?? 0,
								singular: alerts(`label_${entryItem}`, { count: 1 }),
								plural: alerts(`label_${entryItem}`, { count: 2 }),
							})}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isPending}>
							{alerts('alert_delete_cancel')}
						</AlertDialogCancel>
						<AlertDialogAction
							className='bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40'
							disabled={isPending}
							onClick={event => {
								event.preventDefault()
								confirmDelete()
							}}
						>
							{isPending && <Spinner aria-hidden />}
							{alerts('alert_delete_delete')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{!isInstallment && entries.length > 0 && (
				<MoveEntryItems
					open={moveOpen}
					setOpen={open => {
						setMoveOpen(open)
						if (!open) setSelected(new Set())
					}}
					checkedItemIds={selectedIds}
					entryItem={ENTRY_TYPES.EXPENSE}
					parentId={parentId}
					entries={entries}
					items={items.map(item => ({ id: item.id, name: item.name }))}
				/>
			)}
		</div>
	)
}

function ArchivedNote() {
	const t = useTranslations('dashboard')

	return (
		<Alert>
			<ArchiveIcon aria-hidden />
			<AlertDescription>{t('label_archived_readonly')}</AlertDescription>
		</Alert>
	)
}

/**
 * Paid state of a row of an amortization table, with a checkbox to change it.
 * Payments made outside the table (no due date) are always paid.
 */
function RowStatus({
	row,
	today,
	readOnly,
	onTogglePaid,
}: {
	row: {
		id: string
		name: string
		dueDate?: string | null
		isPaid?: boolean
		paidOn?: string | null
	}
	today: string
	readOnly: boolean
	onTogglePaid: (id: string, isPaid: boolean) => void
}) {
	const t = useTranslations('dashboard')

	if (row.dueDate == null) {
		return (
			<Badge variant='outline' className='px-2 py-0.5 text-xs'>
				{t('status_extra')}
			</Badge>
		)
	}

	const isPaid = row.isPaid !== false
	const status = isPaid
		? ({ key: 'paid', label: t('status_row_paid') } as const)
		: row.dueDate < today
			? ({ key: 'overdue', label: t('status_row_overdue') } as const)
			: ({ key: 'inProgress', label: t('status_scheduled') } as const)

	return (
		<div className='space-y-1'>
			<div className='flex items-center gap-2'>
				<Checkbox
					checked={isPaid}
					disabled={readOnly}
					onCheckedChange={checked => onTogglePaid(row.id, checked === true)}
					aria-label={t('label_toggle_paid', { name: row.name })}
				/>
				<Badge
					variant='outline'
					className={cn('px-2 py-0.5 text-xs', STATUS_STYLES[status.key].badge)}
				>
					{status.label}
				</Badge>
			</div>
			{isPaid && row.paidOn && (
				<p className='pl-6 text-xs text-muted-foreground'>
					{paidTiming(daysBetweenDateStrings(row.paidOn, row.dueDate), t)}
				</p>
			)}
		</div>
	)
}

/** A date input inside a table cell, with its error underneath. */
function DateCellInput({
	value,
	onChange,
	label,
	max,
	error,
	errorId,
}: {
	value: string
	onChange: (value: string) => void
	label: string
	max?: string
	error?: string
	errorId: string
}) {
	return (
		<>
			<Input
				type='date'
				value={value}
				max={max}
				onChange={event => onChange(event.target.value)}
				aria-label={label}
				aria-invalid={error != null}
				aria-describedby={error ? errorId : undefined}
				className='min-w-36'
			/>
			{error && (
				<p id={errorId} className='mt-1 text-xs text-destructive'>
					{error}
				</p>
			)}
		</>
	)
}
