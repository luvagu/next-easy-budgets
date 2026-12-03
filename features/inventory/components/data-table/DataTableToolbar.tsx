'use client'

import { useTranslations } from 'next-intl'
import type { ReactTable, RowData } from '@tanstack/react-table'
import type { InventoryTableFeatures } from './tableFeatures'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import type { InventoryCategory } from '../../types/inventory'

interface DataTableToolbarProps<TData extends RowData> {
	table: ReactTable<InventoryTableFeatures, TData>
	categories: InventoryCategory[]
	brands: string[]
	selectedCategory: string
	onCategoryChange: (categoryId: string) => void
	selectedBrand: string
	onBrandChange: (brand: string) => void
	searchRef?: React.Ref<HTMLInputElement>
	search: string
	onSearchChange: (value: string) => void
	/** Sort choice for the stacked (narrow) layout, where headers are hidden. */
	sortValue: string
	onSortChange: (value: string) => void
}

export function DataTableToolbar<TData extends RowData>({
	table,
	categories,
	brands,
	selectedCategory,
	onCategoryChange,
	selectedBrand,
	onBrandChange,
	searchRef,
	search,
	onSearchChange,
	sortValue,
	onSortChange,
}: DataTableToolbarProps<TData>) {
	const t = useTranslations('inventory')

	const COLUMN_LABELS: Record<string, string> = {
		name: t('col_item'),
		unit: t('col_unit'),
		baseCostUsd: t('col_cost'),
		stockQty: t('col_stock'),
		salePrice: t('label_sale_price'),
		profitMarginPct: t('col_margin'),
	}

	const SORT_OPTIONS = [
		['newest', t('sort_newest')],
		['name_asc', t('sort_name_asc')],
		['name_desc', t('sort_name_desc')],
		['stock_asc', t('sort_stock_asc')],
		['stock_desc', t('sort_stock_desc')],
		['price_asc', t('sort_price_asc')],
		['price_desc', t('sort_price_desc')],
	] as const

	const isFiltered =
		search !== '' || selectedCategory !== 'all' || selectedBrand !== 'all'

	return (
		<div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center'>
			{/* Search */}
			<div className='relative min-w-45 max-w-sm flex-1 bg-background'>
				<SearchIcon
					aria-hidden
					className='absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground'
				/>
				<Input
					ref={searchRef}
					type='search'
					aria-keyshortcuts='/'
					aria-label={t('label_search_placeholder')}
					placeholder={t('label_search_placeholder')}
					value={search}
					onChange={e => onSearchChange(e.target.value)}
					className='h-8 pl-8'
				/>
				{search === '' && (
					<kbd
						aria-hidden
						className='pointer-events-none absolute top-1/2 right-2 hidden h-5 -translate-y-1/2 items-center rounded border bg-muted px-1.5 font-mono text-xs text-muted-foreground md:inline-flex'
					>
						/
					</kbd>
				)}
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				{/* Category filter */}
				<Select value={selectedCategory} onValueChange={onCategoryChange}>
					<SelectTrigger
						size='sm'
						className='min-w-30 bg-background'
						aria-label={t('label_category')}
					>
						<SelectValue placeholder={t('label_category')} />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value='all'>{t('label_all_categories')}</SelectItem>
						{categories.map(cat => (
							<SelectItem key={cat.id} value={cat.id}>
								{cat.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				{/* Brand filter */}
				{brands.length > 0 && (
					<Select value={selectedBrand} onValueChange={onBrandChange}>
						<SelectTrigger
							size='sm'
							className='min-w-25 bg-background'
							aria-label={t('label_brand')}
						>
							<SelectValue placeholder={t('label_brand')} />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>{t('label_all_brands')}</SelectItem>
							{brands.map(brand => (
								<SelectItem key={brand} value={brand}>
									{brand}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}

				{/* Sort: only where the table headers are hidden (stacked cards) */}
				<Select value={sortValue} onValueChange={onSortChange}>
					<SelectTrigger
						size='sm'
						className='min-w-36 bg-background @2xl:hidden'
						aria-label={t('label_sort_by')}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{SORT_OPTIONS.map(([value, label]) => (
							<SelectItem key={value} value={value}>
								{label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				{/* Column visibility toggle */}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant='outline' size='sm'>
							<SlidersHorizontalIcon className='size-3.5' aria-hidden />
							<span className='hidden sm:inline'>{t('label_columns')}</span>
							<span className='sr-only sm:hidden'>{t('label_columns')}</span>
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end' className='w-37.5'>
						<DropdownMenuLabel>{t('label_toggle_columns')}</DropdownMenuLabel>
						<DropdownMenuSeparator />
						{table
							.getAllColumns()
							.filter(col => col.getCanHide())
							.map(column => (
								<DropdownMenuCheckboxItem
									key={column.id}
									checked={column.getIsVisible()}
									onCheckedChange={value => column.toggleVisibility(!!value)}
								>
									{COLUMN_LABELS[column.id] ?? column.id}
								</DropdownMenuCheckboxItem>
							))}
					</DropdownMenuContent>
				</DropdownMenu>

				{/* Clear filters */}
				{isFiltered && (
					<Button
						variant='ghost'
						size='sm'
						onClick={() => {
							onSearchChange('')
							onCategoryChange('all')
							onBrandChange('all')
						}}
					>
						{t('label_reset')}
						<XIcon className='size-3.5' aria-hidden />
					</Button>
				)}
			</div>
		</div>
	)
}
