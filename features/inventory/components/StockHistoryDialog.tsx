'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { adjustItemStock } from '../actions/items'
import { fetchItemMovements } from '../actions/data'
import { INVOICE_NUM_PREFIX } from '../constants/constants'
import type { InventoryItemWithCategory } from '../types/inventory'

/** Same ceiling as a Postgres integer column, far above any real count. */
const MAX_STOCK = 2_000_000_000

type Movement = Extract<
	Awaited<ReturnType<typeof fetchItemMovements>>,
	{ ok: true }
>['movements'][number]

const REASON_LABELS = {
	opening: 'reason_opening',
	sale: 'reason_sale',
	refund: 'reason_refund',
	cancellation: 'reason_cancellation',
	restock: 'reason_restock',
	adjustment: 'reason_adjustment',
	import: 'reason_import',
} as const

/** Every change to an item's stock, plus a form to correct the count. */
export function StockHistoryDialog({
	item,
	onClose,
	onChanged,
}: {
	/** `null` keeps the dialog closed. */
	item: InventoryItemWithCategory | null
	onClose: () => void
	/** The stock changed: reload the list and the stats. */
	onChanged: () => void
}) {
	return (
		<Dialog open={item != null} onOpenChange={open => !open && onClose()}>
			<DialogContent className='flex max-h-[90dvh] flex-col gap-4 sm:max-w-2xl'>
				{/* Keyed by item: counts and history start fresh each time */}
				{item && (
					<HistoryBody key={item.id} item={item} onChanged={onChanged} />
				)}
			</DialogContent>
		</Dialog>
	)
}

function HistoryBody({
	item,
	onChanged,
}: {
	item: InventoryItemWithCategory
	onChanged: () => void
}) {
	const t = useTranslations('inventory')
	const format = useFormatter()
	const [movements, setMovements] = useState<Movement[] | null>(null)
	const [failed, setFailed] = useState(false)
	const [stock, setStock] = useState(item.stockQty)
	const [count, setCount] = useState(String(item.stockQty))
	const [note, setNote] = useState('')
	const [isSaving, startSaving] = useTransition()

	const load = useCallback(() => {
		fetchItemMovements(item.id)
			.then(result => {
				if (result.ok) {
					setMovements(result.movements)
					setFailed(false)
				} else {
					setFailed(true)
				}
			})
			.catch(() => setFailed(true))
	}, [item.id])

	useEffect(() => {
		// Loads once the dialog opens for this item
		load()
	}, [load])

	const newQty = Number(count)
	const isValid =
		count.trim() !== '' &&
		Number.isInteger(newQty) &&
		newQty >= 0 &&
		newQty <= MAX_STOCK
	const unchanged = isValid && newQty === stock

	const save = () => {
		if (!isValid || unchanged) return

		startSaving(async () => {
			const result = await adjustItemStock(item.id, {
				newQty,
				note: note.trim() || undefined,
			}).catch(() => null)

			if (!result || result.error) {
				toast.error(result?.message ?? t('label_load_error'))
				return
			}
			toast.success(t('toast_stock_adjusted', { count: newQty }))
			setStock(newQty)
			setNote('')
			load()
			onChanged()
		})
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle>{t('history_title')}</DialogTitle>
				<DialogDescription>
					{t('history_desc', { name: item.name })}
				</DialogDescription>
			</DialogHeader>

			<form
				className='grid gap-3 rounded-md border bg-muted/40 p-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end'
				onSubmit={event => {
					event.preventDefault()
					save()
				}}
			>
				<div className='space-y-1.5'>
					<Label htmlFor='adjust-qty'>{t('adjust_new_qty')}</Label>
					<Input
						id='adjust-qty'
						type='number'
						inputMode='numeric'
						min={0}
						max={MAX_STOCK}
						step={1}
						value={count}
						onChange={event => setCount(event.target.value)}
						aria-invalid={count.trim() !== '' && !isValid}
					/>
				</div>
				<div className='space-y-1.5'>
					<Label htmlFor='adjust-note'>{t('adjust_note')}</Label>
					<Input
						id='adjust-note'
						value={note}
						maxLength={200}
						placeholder={t('adjust_note_placeholder')}
						onChange={event => setNote(event.target.value)}
						autoComplete='off'
					/>
				</div>
				<Button type='submit' disabled={!isValid || unchanged || isSaving}>
					{isSaving && <Spinner aria-hidden />}
					{t('adjust_submit')}
				</Button>
				<p
					role='status'
					className='text-xs text-muted-foreground sm:col-span-3'
				>
					{t('history_current', { count: stock })}
					{unchanged && ` · ${t('adjust_no_change')}`}
				</p>
			</form>

			<div className='min-h-0 flex-1 overflow-auto rounded-md border'>
				<Table>
					<TableHeader className='sticky top-0 bg-card'>
						<TableRow>
							<TableHead>{t('history_col_when')}</TableHead>
							<TableHead>{t('history_col_what')}</TableHead>
							<TableHead className='text-right'>
								{t('history_col_change')}
							</TableHead>
							<TableHead className='hidden text-right sm:table-cell'>
								{t('history_col_after')}
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{failed ? (
							<TableRow>
								<TableCell colSpan={4} className='h-24 text-center'>
									<p role='alert' className='text-destructive'>
										{t('label_load_error')}
									</p>
									<Button
										variant='outline'
										size='sm'
										className='mt-2'
										onClick={load}
									>
										{t('label_retry')}
									</Button>
								</TableCell>
							</TableRow>
						) : movements == null ? (
							Array.from({ length: 4 }).map((_, index) => (
								<TableRow key={index}>
									<TableCell colSpan={4}>
										<Skeleton className='h-5 w-full' aria-hidden />
									</TableCell>
								</TableRow>
							))
						) : movements.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={4}
									className='h-24 text-center text-muted-foreground'
								>
									{t('history_empty')}
								</TableCell>
							</TableRow>
						) : (
							movements.map(movement => (
								<TableRow key={movement.id}>
									<TableCell className='whitespace-nowrap text-muted-foreground'>
										{format.dateTime(movement.createdAt, {
											dateStyle: 'medium',
											timeStyle: 'short',
										})}
									</TableCell>
									<TableCell>
										<span className='font-medium'>
											{t(REASON_LABELS[movement.reason])}
										</span>
										{movement.invoiceNumber != null && (
											<span className='text-muted-foreground'>
												{' '}
												{INVOICE_NUM_PREFIX}
												{movement.invoiceNumber}
											</span>
										)}
										{movement.note && (
											<span className='block text-xs text-muted-foreground'>
												{movement.note}
											</span>
										)}
									</TableCell>
									<TableCell
										className={cn(
											'text-right font-medium tabular-nums',
											movement.delta < 0
												? 'text-red-700 dark:text-[#f88684]'
												: 'text-green-700 dark:text-[#6dd48d]',
										)}
									>
										{movement.delta > 0 ? '+' : ''}
										{movement.delta}
										{/* Narrow screens: the stock after the change sits under the change */}
										<span className='block text-xs font-normal text-muted-foreground sm:hidden'>
											{t('history_col_after')}: {movement.stockAfter}
										</span>
									</TableCell>
									<TableCell className='hidden text-right tabular-nums sm:table-cell'>
										{movement.stockAfter}
									</TableCell>
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</div>
		</>
	)
}
