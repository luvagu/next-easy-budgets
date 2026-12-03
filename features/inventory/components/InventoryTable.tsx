'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState, useTransition } from 'react'
import {
	useTable,
	type SortingState,
	type ColumnVisibilityState,
	type PaginationState,
} from '@tanstack/react-table'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import {
	PlusIcon,
	UploadIcon,
	CalculatorIcon,
	HistoryIcon,
	TagsIcon,
} from 'lucide-react'
import { getColumns } from './data-table/columns'
import { inventoryTableFeatures } from './data-table/tableFeatures'
import { DataTablePagination } from './data-table/DataTablePagination'
import { DataTableToolbar } from './data-table/DataTableToolbar'
import { ItemFormDialog } from './ItemFormDialog'
import { AddStockDialog } from './AddStockDialog'
import { RegisterSaleDialog } from './RegisterSaleDialog'
import { BulkUploadDialog } from './BulkUploadDialog'
import { ReplacementCostCalculator } from './ReplacementCostCalculator'
import { SalesHistoryDialog } from './SalesHistoryDialog'
import { ManageTaxonomyDialog } from './ManageTaxonomyDialog'
import { fetchInventoryData } from '../actions/data'
import { deleteItem } from '../actions/items'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import type {
	InventoryCategory,
	InventoryItemWithCategory,
} from '../types/inventory'

interface InventoryTableProps {
	exchangeRates: Record<string, number>
	onStatsRefresh: () => void
}

export function InventoryTable({
	exchangeRates,
	onStatsRefresh,
}: InventoryTableProps) {
	const t = useTranslations('inventory')
	const [items, setItems] = useState<InventoryItemWithCategory[]>([])
	const [categories, setCategories] = useState<InventoryCategory[]>([])
	const [brands, setBrands] = useState<string[]>([])
	const [totalCount, setTotalCount] = useState(0)
	const [isLoading, startTransition] = useTransition()
	const [loadError, setLoadError] = useState(false)

	// Dialog state
	const [itemFormOpen, setItemFormOpen] = useState(false)
	const [editItem, setEditItem] = useState<InventoryItemWithCategory | null>(
		null,
	)
	const [stockDialogOpen, setStockDialogOpen] = useState(false)
	const [stockItem, setStockItem] = useState<InventoryItemWithCategory | null>(
		null,
	)
	const [saleDialogOpen, setSaleDialogOpen] = useState(false)
	const [bulkUploadOpen, setBulkUploadOpen] = useState(false)
	const [calcOpen, setCalcOpen] = useState(false)
	const [historyOpen, setHistoryOpen] = useState(false)
	const [taxonomyOpen, setTaxonomyOpen] = useState(false)

	// Server-side filter state
	const [selectedCategory, setSelectedCategory] = useState('all')
	const [selectedBrand, setSelectedBrand] = useState('all')
	const [searchInput, setSearchInput] = useState('')
	const [debouncedSearch, setDebouncedSearch] = useState('')

	// Table state
	const [sorting, setSorting] = useState<SortingState>([])
	const [pagination, setPagination] = useState<PaginationState>({
		pageIndex: 0,
		pageSize: 10,
	})
	const [columnVisibility, setColumnVisibility] =
		useLocalStorage<ColumnVisibilityState>('inventoryColumnVisibility', {})

	// Cart state — persisted to localStorage so items survive page refresh
	const [cartItems, setCartItems, clearCart] = useLocalStorage<
		InventoryItemWithCategory[]
	>('inventory-cart', [])

	// Debounce search: after 300 ms of no typing, update debouncedSearch and reset to page 0
	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput)
			setPagination(prev => ({ ...prev, pageIndex: 0 }))
		}, 300)
		return () => clearTimeout(timer)
	}, [searchInput])

	// Bumped by the handlers below to reload the current page after a change
	const [refreshKey, setRefreshKey] = useState(0)
	const refetch = () => setRefreshKey(key => key + 1)

	// Main fetch: runs on every pagination / filter change, and on `refetch()`
	useEffect(() => {
		// A newer request makes this one stale: ignore its answer so a slow
		// response cannot overwrite a newer one
		let isStale = false

		startTransition(async () => {
			// A network failure rejects the call; treat it like a failed load
			const result = await fetchInventoryData({
				categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
				brand: selectedBrand !== 'all' ? selectedBrand : undefined,
				search: debouncedSearch || undefined,
				limit: pagination.pageSize,
				offset: pagination.pageIndex * pagination.pageSize,
				sortBy: sorting[0]?.id,
				sortDir: sorting[0]?.desc ? 'desc' : 'asc',
			}).catch(() => ({ ok: false as const }))
			if (isStale) return

			if (result.ok) {
				setLoadError(false)
				setItems(result.items as InventoryItemWithCategory[])
				setCategories(result.categories)
				setBrands(result.brands)
				setTotalCount(result.totalCount)
			} else {
				setLoadError(true)
			}
		})

		return () => {
			isStale = true
		}
	}, [
		pagination.pageIndex,
		pagination.pageSize,
		debouncedSearch,
		selectedCategory,
		selectedBrand,
		sorting,
		refreshKey,
	])

	// Reset page when category/brand filters change
	const handleCategoryChange = (value: string) => {
		setSelectedCategory(value)
		setPagination(prev => ({ ...prev, pageIndex: 0 }))
	}

	const handleBrandChange = (value: string) => {
		setSelectedBrand(value)
		setPagination(prev => ({ ...prev, pageIndex: 0 }))
	}

	// Action handlers
	const handleEdit = (item: InventoryItemWithCategory) => {
		setEditItem(item)
		setItemFormOpen(true)
	}

	const handleAddStock = (item: InventoryItemWithCategory) => {
		setStockItem(item)
		setStockDialogOpen(true)
	}

	const handleFormSuccess = () => {
		refetch()
		onStatsRefresh()
	}

	const handleSaleSuccess = () => {
		refetch()
		onStatsRefresh()
		clearCart()
	}

	const handleSaleItemRemoved = (itemId: string) => {
		setCartItems(prev => prev.filter(i => i.id !== itemId))
	}

	const handleClearCart = () => {
		clearCart()
		setSaleDialogOpen(false)
	}

	const handleDelete = async (item: InventoryItemWithCategory) => {
		const result = await deleteItem(item.id)
		if (result.error) {
			toast.error(result.message)
		} else {
			toast.success(t('toast_item_deleted'))
			refetch()
			onStatsRefresh()
		}
	}

	// Cart handlers
	const handleAddToCart = (item: InventoryItemWithCategory) => {
		const isAlreadyInCart = cartItems.some(i => i.id === item.id)
		setCartItems(prev =>
			isAlreadyInCart ? prev.filter(i => i.id !== item.id) : [...prev, item],
		)
		if (isAlreadyInCart) {
			toast.warning(t('toast_item_removed_from_cart', { item: item.name }))
		} else {
			toast.success(t('toast_item_added_to_cart', { item: item.name }))
		}
	}

	const handleOpenCart = () => {
		if (cartItems.length === 0) {
			toast.warning(t('toast_select_items'))
			return
		}
		setSaleDialogOpen(true)
	}

	const columns = useMemo(
		() =>
			getColumns({
				onEdit: handleEdit,
				onAddStock: handleAddStock,
				onDelete: handleDelete,
				onAddToCart: handleAddToCart,
				cartItems,
				t,
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[cartItems],
	)

	const table = useTable({
		features: inventoryTableFeatures,
		data: items,
		columns,
		getRowId: row => row.id,
		state: {
			sorting,
			columnVisibility,
			pagination,
		},
		// Sorting runs on the server, so it applies to every page, not only the
		// rows on screen. A new sort starts again from the first page.
		manualSorting: true,
		onSortingChange: updater => {
			setSorting(updater)
			setPagination(prev => ({ ...prev, pageIndex: 0 }))
		},
		onPaginationChange: setPagination,
		onColumnVisibilityChange: v => {
			const newVal = typeof v === 'function' ? v(columnVisibility) : v
			setColumnVisibility(newVal)
		},
		manualPagination: true,
		pageCount: Math.ceil(totalCount / pagination.pageSize),
	})

	// Default USD amount for calculator — sum of cart items' sale prices
	const cartTotal = cartItems.reduce(
		(sum: number, r) => sum + r.baseSalePriceUsd,
		0,
	)

	return (
		<div className='space-y-4 sm:space-y-6'>
			{/* Primary actions */}
			<div className='grid grid-cols-2 sm:grid-cols-4 gap-2'>
				<Button
					size='sm'
					onClick={() => {
						setEditItem(null)
						setItemFormOpen(true)
					}}
				>
					<PlusIcon className='size-3.5' />
					{t('label_add_item')}
				</Button>
				<Button
					size='sm'
					variant='outline'
					className='text-orange-700 dark:text-orange-300'
					onClick={() => setCalcOpen(true)}
				>
					<CalculatorIcon className='size-3.5' />
					{t('label_calculator')}
				</Button>
				<Button
					size='sm'
					variant='outline'
					onClick={() => setBulkUploadOpen(true)}
				>
					<UploadIcon className='size-3.5' />
					{t('label_bulk_upload')}
				</Button>
				<Button
					size='sm'
					variant='outline'
					onClick={() => setHistoryOpen(true)}
				>
					<HistoryIcon className='size-3.5' />
					{t('label_sales_history')}
				</Button>
				<Button
					size='sm'
					variant='outline'
					onClick={() => setTaxonomyOpen(true)}
				>
					<TagsIcon className='size-3.5' />
					{t('label_manage_taxonomy')}
				</Button>
			</div>

			<DataTableToolbar
				table={table}
				categories={categories}
				brands={brands}
				selectedCategory={selectedCategory}
				onCategoryChange={handleCategoryChange}
				selectedBrand={selectedBrand}
				onBrandChange={handleBrandChange}
				search={searchInput}
				onSearchChange={setSearchInput}
				cartCount={cartItems.length}
				onOpenCart={handleOpenCart}
			/>

			<div className='rounded-md border bg-card -mt-2 sm:-mt-3'>
				<Table>
					<TableHeader>
						{table.getHeaderGroups().map(headerGroup => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map(header => (
									<TableHead
										key={header.id}
										style={{
											width:
												header.getSize() !== 150 ? header.getSize() : undefined,
										}}
									>
										{header.isPlaceholder ? null : (
											<table.FlexRender header={header} />
										)}
									</TableHead>
								))}
							</TableRow>
						))}
					</TableHeader>
					<TableBody>
						{isLoading ? (
							// Skeleton rows — one placeholder row per page slot
							Array.from({ length: pagination.pageSize }).map((_, i) => (
								<TableRow key={i}>
									{table.getVisibleLeafColumns().map(col => (
										<TableCell key={col.id}>
											<Skeleton className='h-6 w-full' />
										</TableCell>
									))}
								</TableRow>
							))
						) : loadError ? (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className='h-32 text-center'
								>
									<p role='alert' className='font-medium text-destructive'>
										{t('label_load_error')}
									</p>
									<p className='mt-1 text-sm text-muted-foreground'>
										{t('label_load_error_desc')}
									</p>
									<Button
										variant='outline'
										size='sm'
										className='mt-3'
										onClick={refetch}
									>
										{t('label_retry')}
									</Button>
								</TableCell>
							</TableRow>
						) : table.getRowModel().rows.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className='h-32 text-center text-muted-foreground'
								>
									{t('label_no_items')}
								</TableCell>
							</TableRow>
						) : (
							table.getRowModel().rows.map(row => (
								<TableRow key={row.id}>
									{row.getVisibleCells().map(cell => (
										<TableCell key={cell.id}>
											<table.FlexRender cell={cell} />
										</TableCell>
									))}
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</div>

			<DataTablePagination table={table} totalCount={totalCount} />

			{/* Dialogs */}
			<ItemFormDialog
				open={itemFormOpen}
				onOpenChange={setItemFormOpen}
				editItem={editItem}
				categoryNames={categories.map(c => c.name)}
				brandNames={brands}
				onSuccess={handleFormSuccess}
			/>

			<AddStockDialog
				open={stockDialogOpen}
				onOpenChange={setStockDialogOpen}
				item={stockItem}
				onSuccess={handleFormSuccess}
			/>

			<RegisterSaleDialog
				open={saleDialogOpen}
				onOpenChange={setSaleDialogOpen}
				selectedItems={cartItems}
				onSuccess={handleSaleSuccess}
				onItemRemoved={handleSaleItemRemoved}
				onClearCart={handleClearCart}
			/>

			<BulkUploadDialog
				open={bulkUploadOpen}
				onOpenChange={setBulkUploadOpen}
				onSuccess={handleFormSuccess}
			/>

			<ReplacementCostCalculator
				open={calcOpen}
				onOpenChange={setCalcOpen}
				exchangeRates={exchangeRates}
				defaultUsdAmount={cartTotal}
			/>

			<SalesHistoryDialog
				open={historyOpen}
				onOpenChange={setHistoryOpen}
				onStockChanged={handleFormSuccess}
			/>

			<ManageTaxonomyDialog
				open={taxonomyOpen}
				onOpenChange={setTaxonomyOpen}
				onChanged={handleFormSuccess}
			/>
		</div>
	)
}
