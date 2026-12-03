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
	categories,
	onAddToSale,
	onMoveToCategory,
	onExport,
	onDelete,
	onClear,
}: {
	count: number
	categories: InventoryCategory[]
	onAddToSale: () => void
	onMoveToCategory: (categoryId: string) => void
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
			<Button size='sm' variant='outline' onClick={onAddToSale}>
				<ShoppingCartIcon className='size-3.5' aria-hidden />
				{t('label_bulk_add_to_sale')}
			</Button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size='sm' variant='outline'>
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
			<Button size='sm' variant='outline' onClick={onExport}>
				<DownloadIcon className='size-3.5' aria-hidden />
				{t('label_bulk_export')}
			</Button>
			<Button
				size='sm'
				variant='outline'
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
