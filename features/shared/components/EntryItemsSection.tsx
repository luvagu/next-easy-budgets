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
	updateLoanInstallments,
} from '@/features/loans/actions/loans'
import { getEntryItemsSchema } from '@/features/shared/schemas/entries'
import { Link } from '@/i18n/navigation'
import { normalizeSearch } from '@/lib/entryStatus'
import { curencyFormatter } from '@/lib/utils'
import { useAddItem } from './AddItemSheet'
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

type Draft = { id: string; name: string; amount: number }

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
	const [draftErrors, setDraftErrors] = useState<{
		name?: string
		amount?: string
	}>({})
	const [deleteIds, setDeleteIds] = useState<string[] | null>(null)
	const [moveOpen, setMoveOpen] = useState(false)
	const [isPending, startTransition] = useTransition()

	const isInstallment = entryItem === ENTRY_TYPES.INSTALLMENT
	const entryType = isInstallment ? ENTRY_TYPES.LOAN : ENTRY_TYPES.BUDGET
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
		(draft.name !== original.name || draft.amount !== original.amount)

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

	const startEdit = (row: Draft) => {
		setDraft({ id: row.id, name: row.name, amount: row.amount })
		setDraftErrors({})
	}

	const cancelEdit = () => {
		setDraft(null)
		setDraftErrors({})
	}

	const saveEdit = () => {
		if (draft == null) return

		const parsed = getEntryItemsSchema(forms('required')).safeParse({
			items: [draft],
		})

		if (!parsed.success) {
			const errors: { name?: string; amount?: string } = {}

			for (const issue of parsed.error.issues) {
				const field = issue.path[2]
				if ((field === 'name' || field === 'amount') && !errors[field]) {
					errors[field] = issue.message
				}
			}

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

	const columnCount = readOnly ? 4 : 6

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
										<TableCell className='whitespace-nowrap text-muted-foreground'>
											{format.dateTime(new Date(row.createdAt), {
												year: 'numeric',
												month: 'short',
												day: 'numeric',
											})}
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
								{t('label_items_total')}
							</TableCell>
							<TableCell className='text-right tabular-nums'>
								{money(visibleSum)}
							</TableCell>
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
