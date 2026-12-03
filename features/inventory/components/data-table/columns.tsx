'use client'

import { ColumnDef } from '@tanstack/react-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	ArrowUpDownIcon,
	HistoryIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PackagePlusIcon,
	ShoppingCartIcon,
	TrashIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { lowStockLevel } from '../../lib/stock'
import type { InventoryItemWithCategory } from '../../types/inventory'
import type { InventoryTableFeatures } from './tableFeatures'

type ColumnsConfig = {
	onEdit: (item: InventoryItemWithCategory) => void
	onAddStock: (item: InventoryItemWithCategory) => void
	onDelete: (item: InventoryItemWithCategory) => void
	onArchive: (item: InventoryItemWithCategory) => void
	onHistory: (item: InventoryItemWithCategory) => void
	onAddToCart: (item: InventoryItemWithCategory) => void
	cartIds: Set<string>
	isSelected: (id: string) => boolean
	onToggleSelect: (id: string, selected: boolean) => void
	/** Header checkbox: every row of the page selected / some selected. */
	pageSelection: 'all' | 'some' | 'none'
	onTogglePage: (selected: boolean) => void
	formatMoney: (value: number) => string
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	t: (key: any, values?: any) => string
}

export function getColumns(
	config: ColumnsConfig,
): ColumnDef<InventoryTableFeatures, InventoryItemWithCategory>[] {
	const {
		onEdit,
		onAddStock,
		onDelete,
		onArchive,
		onHistory,
		onAddToCart,
		cartIds,
		isSelected,
		onToggleSelect,
		pageSelection,
		onTogglePage,
		formatMoney,
		t,
	} = config

	return [
		// ─── Row selection (bulk actions) ───────────────────
		{
			id: 'select',
			enableHiding: false,
			size: 36,
			header: () => (
				<Checkbox
					checked={
						pageSelection === 'all'
							? true
							: pageSelection === 'some'
								? 'indeterminate'
								: false
					}
					onCheckedChange={checked => onTogglePage(checked === true)}
					aria-label={t('label_select_all_page')}
				/>
			),
			cell: ({ row }) => (
				<Checkbox
					checked={isSelected(row.original.id)}
					onCheckedChange={checked =>
						onToggleSelect(row.original.id, checked === true)
					}
					aria-label={t('label_select_row', { name: row.original.name })}
				/>
			),
		},

		// ─── Add to Cart (pinned first so it's always visible on mobile) ─────
		{
			id: 'cart',
			enableHiding: false,
			size: 40,
			header: () => <span className='sr-only'>{t('label_add_to_cart')}</span>,
			cell: ({ row }) => {
				const item = row.original
				const isInCart = cartIds.has(item.id)
				const outOfStock = item.stockQty <= 0 || item.isArchived
				return (
					<Button
						variant='ghost'
						size='icon-sm'
						disabled={outOfStock}
						onClick={() => onAddToCart(item)}
						aria-pressed={outOfStock ? undefined : isInCart}
						// A toggle keeps one name; `aria-pressed` carries the state
						aria-label={
							item.isArchived
								? t('label_archived_badge')
								: outOfStock
									? t('label_out_of_stock')
									: t('label_add_to_cart')
						}
						className={cn(
							isInCart && !outOfStock && 'text-green-700 dark:text-[#6dd48d]',
						)}
					>
						<ShoppingCartIcon
							className={cn(
								'size-4',
								isInCart && !outOfStock && 'fill-current',
							)}
						/>
					</Button>
				)
			},
		},

		// ─── Name / Category / Brand ─────────────────────
		{
			accessorKey: 'name',
			header: ({ column }) => (
				<Button
					variant='ghost'
					size='sm'
					className='-ml-3'
					aria-label={t('label_sort_column', { column: t('col_item') })}
					onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
				>
					{t('col_item')}
					<ArrowUpDownIcon className='size-3.5' />
				</Button>
			),
			cell: ({ row }) => {
				const item = row.original
				return (
					<div className='min-w-35'>
						<div className='font-medium leading-tight'>{item.name}</div>
						<div className='text-xs text-muted-foreground leading-tight'>
							{item.category.name}
							{item.sku && (
								<span className='font-mono'>
									{' · '}
									{item.sku}
								</span>
							)}
						</div>
						{item.brand && (
							<div className='text-xs italic text-muted-foreground leading-tight'>
								{item.brand}{' '}
							</div>
						)}
						{item.isArchived && (
							<Badge variant='secondary' className='mt-1'>
								{t('label_archived_badge')}
							</Badge>
						)}
					</div>
				)
			},
		},

		// ─── Unit ────────────────────────────────────────
		{
			accessorKey: 'unit',
			header: t('col_unit'),
			cell: ({ row }) => (
				<span className='text-muted-foreground'>{row.getValue('unit')}</span>
			),
		},

		// ─── Base Cost ───────────────────────────────────
		{
			accessorKey: 'baseCostUsd',
			header: t('col_cost'),
			cell: ({ row }) => (
				<span className='tabular-nums'>
					{formatMoney(row.getValue('baseCostUsd'))}
				</span>
			),
		},

		// ─── Stock Qty ───────────────────────────────────
		{
			accessorKey: 'stockQty',
			header: ({ column }) => (
				<Button
					variant='ghost'
					size='sm'
					className='-ml-3'
					aria-label={t('label_sort_column', { column: t('col_stock') })}
					onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
				>
					{t('col_stock')}
					<ArrowUpDownIcon className='size-3.5' />
				</Button>
			),
			cell: ({ row }) => {
				const qty: number = row.getValue('stockQty')
				const isLow = qty > 0 && qty <= lowStockLevel(row.original)
				return (
					<Badge
						variant={qty === 0 ? 'destructive' : 'outline'}
						className={
							isLow
								? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300'
								: ''
						}
					>
						{qty}
					</Badge>
				)
			},
		},

		// ─── Sale Price (USD) ────────────────────────────
		{
			id: 'salePrice',
			accessorKey: 'baseSalePriceUsd',
			header: ({ column }) => (
				<Button
					variant='ghost'
					size='sm'
					className='-ml-3'
					aria-label={t('label_sort_column', {
						column: t('col_price', { currency: 'USD' }),
					})}
					onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
				>
					{t('col_price', { currency: 'USD' })}
					<ArrowUpDownIcon className='size-3.5' />
				</Button>
			),
			cell: ({ row }) => (
				<span className='tabular-nums font-medium'>
					{formatMoney(row.original.baseSalePriceUsd)}
				</span>
			),
		},

		// ─── Profit Margin ───────────────────────────────
		{
			accessorKey: 'profitMarginPct',
			header: t('col_margin'),
			cell: ({ row }) => {
				const margin: number = row.getValue('profitMarginPct')
				return (
					<Badge variant='secondary' className='tabular-nums'>
						{parseFloat(margin.toFixed(2))}%
					</Badge>
				)
			},
		},

		// ─── Actions ─────────────────────────────────────
		{
			id: 'actions',
			enableHiding: false,
			header: () => <span className='sr-only'>{t('label_actions')}</span>,
			cell: ({ row }) => {
				const item = row.original
				return (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant='ghost'
								size='icon-sm'
								aria-label={t('label_open_menu', { name: item.name })}
							>
								<MoreHorizontalIcon className='size-4' aria-hidden />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align='end'>
							<DropdownMenuItem onClick={() => onEdit(item)}>
								<PencilIcon className='size-3.5' />
								{t('label_edit_item')}
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onAddStock(item)}>
								<PackagePlusIcon className='size-3.5' />
								{t('label_add_stock')}{' '}
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onHistory(item)}>
								<HistoryIcon className='size-3.5' />
								{t('label_stock_history')}
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => onArchive(item)}>
								{item.isArchived ? (
									<ArchiveRestoreIcon className='size-3.5' />
								) : (
									<ArchiveIcon className='size-3.5' />
								)}
								{item.isArchived ? t('label_restore') : t('label_archive')}
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								className='text-destructive focus:text-destructive'
								onClick={() => onDelete(item)}
							>
								<TrashIcon className='size-3.5' />
								{t('label_delete')}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				)
			},
		},
	]
}
