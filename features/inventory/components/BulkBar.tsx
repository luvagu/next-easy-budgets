'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	DownloadIcon,
	ShoppingCartIcon,
	TagIcon,
	Trash2Icon,
	XIcon,
} from 'lucide-react'
import type { InventoryCategory } from '../types/inventory'

/** Actions for the rows ticked in the table (current page). */
export function BulkBar({
	count,
	allMatching,
	offer,
	isBusy,
	categories,
	onAddToSale,
	onMoveToCategory,
	showArchived,
	onArchive,
	onExport,
	onDelete,
	onClear,
}: {
	count: number
	/** Everything matching the filters is selected, not only the ticked rows. */
	allMatching: boolean
	/** Shown when the whole page is ticked and more rows match the filters. */
	offer?: { pageCount: number; total: number; onSelectAll: () => void }
	isBusy: boolean
	categories: InventoryCategory[]
	onAddToSale: () => void
	onMoveToCategory: (categoryId: string) => void
	/** Archived tab: the archive action becomes Restore. */
	showArchived: boolean
	onArchive: () => void
	onExport: () => void
	onDelete: () => void
	onClear: () => void
}) {
	const t = useTranslations('inventory')

	return (
		<div
			role='toolbar'
			aria-label={t('label_bulk_actions')}
			className='flex flex-wrap items-center gap-2 rounded-md border bg-muted px-3 py-2'
		>
			<p role='status' className='mr-1 text-sm font-medium tabular-nums'>
				{t('label_bulk_selected', { count })}
			</p>
			{offer && (
				<p className='flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground'>
					{t('label_page_selected', { count: offer.pageCount })}
					<Button
						size='sm'
						variant='link'
						className='h-auto p-0'
						onClick={offer.onSelectAll}
					>
						{t('label_select_all_matching', { count: offer.total })}
					</Button>
				</p>
			)}
			{allMatching && (
				<p className='text-sm text-muted-foreground'>
					{t('label_all_matching_selected')}
				</p>
			)}
			<Button
				size='sm'
				variant='outline'
				disabled={isBusy}
				onClick={onAddToSale}
			>
				<ShoppingCartIcon className='size-3.5' aria-hidden />
				{t('label_bulk_add_to_sale')}
			</Button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size='sm' variant='outline' disabled={isBusy}>
						<TagIcon className='size-3.5' aria-hidden />
						{t('label_bulk_change_category')}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align='start' className='max-h-72 overflow-y-auto'>
					<DropdownMenuLabel>{t('label_move_to_category')}</DropdownMenuLabel>
					<DropdownMenuSeparator />
					{categories.map(category => (
						<DropdownMenuItem
							key={category.id}
							onSelect={() => onMoveToCategory(category.id)}
						>
							{category.name}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
			<Button size='sm' variant='outline' disabled={isBusy} onClick={onArchive}>
				{showArchived ? (
					<ArchiveRestoreIcon className='size-3.5' aria-hidden />
				) : (
					<ArchiveIcon className='size-3.5' aria-hidden />
				)}
				{showArchived ? t('label_bulk_restore') : t('label_bulk_archive')}
			</Button>
			<Button size='sm' variant='outline' disabled={isBusy} onClick={onExport}>
				<DownloadIcon className='size-3.5' aria-hidden />
				{t('label_bulk_export')}
			</Button>
			<Button
				size='sm'
				variant='outline'
				disabled={isBusy}
				className='text-destructive hover:text-destructive'
				onClick={onDelete}
			>
				<Trash2Icon className='size-3.5' aria-hidden />
				{t('label_bulk_delete')}
			</Button>
			<Button size='sm' variant='ghost' className='ml-auto' onClick={onClear}>
				<XIcon className='size-3.5' aria-hidden />
				{t('label_bulk_clear')}
			</Button>
		</div>
	)
}
