'use client'

import { useTranslations } from 'next-intl'
import {
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
	useTransition,
} from 'react'
import {
	useTable,
	type SortingState,
	type ColumnVisibilityState,
	type PaginationState,
} from '@tanstack/react-table'
import {
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertTriangleIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { SegmentedControl } from '@/features/shared/components/SegmentedControl'
import { getColumns } from './data-table/columns'
import { inventoryTableFeatures } from './data-table/tableFeatures'
import { DataTablePagination } from './data-table/DataTablePagination'
import { DataTableToolbar } from './data-table/DataTableToolbar'
import { InventoryHeader } from './InventoryHeader'
import { InventoryCommandMenu } from './InventoryCommandMenu'
import { InventoryStats } from './InventoryStats'
import { InventoryInsights } from './InventoryInsights'
import { BulkBar } from './BulkBar'
import { DeleteItemsDialog } from './DeleteItemsDialog'
import { SaleBottomBar } from './SaleBottomBar'
import { ItemFormDialog } from './ItemFormDialog'
import { AddStockDialog } from './AddStockDialog'
import { SalePanel } from './SalePanel'
import { BulkUploadDialog } from './BulkUploadDialog'
import { ReplacementCostCalculator } from './ReplacementCostCalculator'
import { RegionDialog } from './RegionDialog'
import type { RegionSetting } from '../lib/region'
import { SalesHistoryDialog } from './SalesHistoryDialog'
import { ManageTaxonomyDialog } from './ManageTaxonomyDialog'
import {
	fetchInventoryData,
	fetchItemsByIds,
	fetchSelectedItems,
} from '../actions/data'
import {
	archiveItems,
	deleteItems,
	moveItemsToCategory,
} from '../actions/items'
import { downloadCsv, itemsToCsv } from '../lib/exportCsv'
import { foldText } from '../lib/text'
import { useItemSelection } from '../lib/useItemSelection'
import { useUsd } from '../lib/useUsd'
import { MAX_SALE_ITEMS, type StockCounts } from '../lib/stock'
import { StockHistoryDialog } from './StockHistoryDialog'
import { MAX_BULK_ITEMS } from '../schemas/inventory'
import type { ItemFilters, ItemSelection } from '../db/items'
import type {
	DashboardStats,
	InventoryCategory,
	InventoryItemWithCategory,
	InventoryInsights as InventoryInsightsData,
} from '../types/inventory'

type Tab = 'all' | 'low' | 'out' | 'sale' | 'archived'

const TABS: Tab[] = ['all', 'low', 'out', 'sale', 'archived']

const SORT_VALUES: Record<string, SortingState> = {
	newest: [],
	name_asc: [{ id: 'name', desc: false }],
	name_desc: [{ id: 'name', desc: true }],
	stock_asc: [{ id: 'stockQty', desc: false }],
	stock_desc: [{ id: 'stockQty', desc: true }],
	price_asc: [{ id: 'salePrice', desc: false }],
	price_desc: [{ id: 'salePrice', desc: true }],
}

function sortValueOf(sorting: SortingState) {
	const first = sorting[0]
	if (!first) return 'newest'
	const prefix =
		first.id === 'name' ? 'name' : first.id === 'stockQty' ? 'stock' : 'price'

	return `${prefix}_${first.desc ? 'desc' : 'asc'}`
}

/** Column ids whose cell gets a label in the stacked card layout. */
const STACK_LABELS: Record<
	string,
	'col_unit' | 'col_cost' | 'col_stock' | 'label_sale_price' | 'col_margin'
> = {
	unit: 'col_unit',
	baseCostUsd: 'col_cost',
	stockQty: 'col_stock',
	salePrice: 'label_sale_price',
	profitMarginPct: 'col_margin',
}

/** Where each cell goes in the stacked card (a 4-column grid). */
const STACK_CELL: Record<string, string> = {
	select: '@max-2xl:col-start-1 @max-2xl:row-start-1',
	name: '@max-2xl:col-start-2 @max-2xl:row-start-1',
	cart: '@max-2xl:col-start-3 @max-2xl:row-start-1',
	actions: '@max-2xl:col-start-4 @max-2xl:row-start-1',
}
const STACK_METRIC =
	'@max-2xl:col-span-4 @max-2xl:flex @max-2xl:justify-between @max-2xl:gap-3 @max-2xl:py-0.5 @max-2xl:before:text-muted-foreground @max-2xl:before:content-[attr(data-label)]'

const EMPTY_ITEMS: InventoryItemWithCategory[] = []

interface InventoryTableProps {
	title: string
	/** Shown under the header (the credit invoices that are due). */
	notice?: React.ReactNode
	/** `?sales=open` in the URL: show the sales history. */
	openSales?: boolean

	/** `null` while the stats load (they must not block the table). */
	stats: DashboardStats | null
	/** `null` while the insights load. */
	insights: InventoryInsightsData | null
	exchangeRates: Record<string, number>
	onNeedRates: () => void
	/** The regional Replacement Cost Calculator applies to this user. */
	calculatorEnabled: boolean
	region: {
		setting: RegionSetting
		detected: string | null
		onSave: (value: RegionSetting) => Promise<void>
	}
	onStatsRefresh: () => void
}

export function InventoryTable({
	title,
	notice,
	openSales = false,

	stats,
	insights,
	exchangeRates,
	onNeedRates,
	calculatorEnabled,
	region,
	onStatsRefresh,
}: InventoryTableProps) {
	const t = useTranslations('inventory')
	const router = useRouter()
	const formatMoney = useUsd()
	const captionId = useId()

	const [items, setItems] = useState<InventoryItemWithCategory[]>([])
	const [categories, setCategories] = useState<InventoryCategory[]>([])
	const [brands, setBrands] = useState<string[]>([])
	const [totalCount, setTotalCount] = useState(0)
	const [stockCounts, setStockCounts] = useState<StockCounts>({
		all: 0,
		low: 0,
		out: 0,
		archived: 0,
	})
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
	const [saleOpen, setSaleOpen] = useState(false)
	const [bulkUploadOpen, setBulkUploadOpen] = useState(false)
	const [calcOpen, setCalcOpen] = useState(false)
	const [regionOpen, setRegionOpen] = useState(false)
	const openCalculator = () => {
		onNeedRates()
		setCalcOpen(true)
	}
	const [historyOpen, setHistoryOpen] = useState(openSales)
	// A link to this page while already on it (the reminders panel) opens it too
	const [seenOpenSales, setSeenOpenSales] = useState(openSales)
	if (openSales !== seenOpenSales) {
		setSeenOpenSales(openSales)
		if (openSales) setHistoryOpen(true)
	}
	const [taxonomyOpen, setTaxonomyOpen] = useState(false)
	const [commandOpen, setCommandOpen] = useState(false)
	const [historyItem, setHistoryItem] =
		useState<InventoryItemWithCategory | null>(null)

	// Server-side filter state (also kept in the URL)
	const [tab, setTab] = useState<Tab>('all')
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

	// The URL is read once after hydration; nothing is fetched before that, so
	// the first request already has the right filters.
	const [ready, setReady] = useState(false)

	useEffect(() => {
		const params = new URLSearchParams(window.location.search)
		const urlTab = params.get('stock')
		/* eslint-disable react-hooks/set-state-in-effect */
		if (urlTab && (TABS as string[]).includes(urlTab)) setTab(urlTab as Tab)
		setSelectedCategory(params.get('cat') ?? 'all')
		setSelectedBrand(params.get('brand') ?? 'all')
		const q = params.get('q') ?? ''
		setSearchInput(q)
		setDebouncedSearch(q)
		setSorting(SORT_VALUES[params.get('sort') ?? ''] ?? [])
		const page = Number(params.get('page'))
		if (Number.isInteger(page) && page > 1) {
			setPagination(prev => ({ ...prev, pageIndex: page - 1 }))
		}
		setReady(true)
		/* eslint-enable react-hooks/set-state-in-effect */
	}, [])

	// Keep the URL in step with the filters (shareable, survives a reload)
	useEffect(() => {
		if (!ready) return
		const params = new URLSearchParams()
		if (tab !== 'all') params.set('stock', tab)
		if (selectedCategory !== 'all') params.set('cat', selectedCategory)
		if (selectedBrand !== 'all') params.set('brand', selectedBrand)
		if (debouncedSearch) params.set('q', debouncedSearch)
		if (sorting[0]) params.set('sort', sortValueOf(sorting))
		if (pagination.pageIndex > 0) {
			params.set('page', String(pagination.pageIndex + 1))
		}
		const query = params.toString()
		window.history.replaceState(
			null,
			'',
			`${window.location.pathname}${query ? `?${query}` : ''}`,
		)
	}, [
		ready,
		tab,
		selectedCategory,
		selectedBrand,
		debouncedSearch,
		sorting,
		pagination.pageIndex,
	])

	// Sale basket: only the ids are saved. Name, price and stock are read from
	// the server, so a price changed since the item was added is never used.
	const [cartIds, setCartIds, clearCart, cartHydrated] = useLocalStorage<
		string[]
	>('inventory-cart-ids', [])
	const [fetchedCart, setFetchedCart] = useState<InventoryItemWithCategory[]>(
		[],
	)
	const [cartRefresh, setCartRefresh] = useState(0)
	const cartIdSet = useMemo(() => new Set(cartIds), [cartIds])
	const cartKey = cartIds.join(',')

	const cartItems = useMemo(
		() =>
			cartIds.length === 0
				? EMPTY_ITEMS
				: fetchedCart.filter(item => cartIdSet.has(item.id)),
		[cartIds.length, fetchedCart, cartIdSet],
	)

	// Debounce search: after 300 ms of no typing, update debouncedSearch and
	// go back to the first page (only when the text really changed)
	useEffect(() => {
		if (searchInput === debouncedSearch) return
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput)
			setPagination(prev => ({ ...prev, pageIndex: 0 }))
		}, 300)
		return () => clearTimeout(timer)
	}, [searchInput, debouncedSearch])

	// Bumped by the handlers below to reload the current page after a change
	const [refreshKey, setRefreshKey] = useState(0)
	const refetch = () => setRefreshKey(key => key + 1)

	// Main fetch: runs on every pagination / filter change, and on `refetch()`
	useEffect(() => {
		if (!ready) return
		// A newer request makes this one stale: ignore its answer so a slow
		// response cannot overwrite a newer one
		let isStale = false

		startTransition(async () => {
			// A network failure rejects the call; treat it like a failed load
			const result = await fetchInventoryData({
				categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
				brand: selectedBrand !== 'all' ? selectedBrand : undefined,
				search: debouncedSearch || undefined,
				stock: tab === 'low' || tab === 'out' ? tab : undefined,
				archived: tab === 'archived',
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
				setStockCounts(result.stockCounts)
			} else {
				setLoadError(true)
			}
		})

		return () => {
			isStale = true
		}
	}, [
		ready,
		pagination.pageIndex,
		pagination.pageSize,
		debouncedSearch,
		selectedCategory,
		selectedBrand,
		tab,
		sorting,
		refreshKey,
	])

	// Basket items: reload when the ids change, after a data change, and each
	// time the sale panel opens
	useEffect(() => {
		if (!cartHydrated || cartIds.length === 0) return
		let isStale = false

		fetchItemsByIds(cartIds)
			.then(result => {
				if (isStale || !result.ok) return
				setFetchedCart(result.items as InventoryItemWithCategory[])
				// Drop items that no longer exist (deleted elsewhere)
				const found = new Set(result.items.map(item => item.id))
				if (cartIds.some(id => !found.has(id))) {
					setCartIds(prev => prev.filter(id => found.has(id)))
				}
			})
			.catch(() => {})

		return () => {
			isStale = true
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [cartKey, cartHydrated, refreshKey, cartRefresh])

	// Bulk selection: survives page and sort changes; filters reset it
	const isSaleTab = tab === 'sale'
	const selection = useItemSelection(totalCount)

	// The "In sale" tab filters locally, so its search applies as you type
	const selectionScope = isSaleTab ? searchInput : debouncedSearch
	useEffect(() => {
		selection.clear()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [tab, selectedCategory, selectedBrand, selectionScope])

	// The filters a server-side "everything matching" selection is built from
	const selectionFilters = useMemo<ItemFilters>(
		() => ({
			categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
			brand: selectedBrand !== 'all' ? selectedBrand : undefined,
			search: debouncedSearch || undefined,
			stock: tab === 'low' || tab === 'out' ? tab : undefined,
			archived: tab === 'archived',
		}),
		[selectedCategory, selectedBrand, debouncedSearch, tab],
	)
	const [isBulkBusy, startBulk] = useTransition()

	// Reset page when a filter changes
	const resetPage = () => setPagination(prev => ({ ...prev, pageIndex: 0 }))

	const handleCategoryChange = (value: string) => {
		setSelectedCategory(value)
		resetPage()
	}

	const handleBrandChange = (value: string) => {
		setSelectedBrand(value)
		resetPage()
	}

	const handleTabChange = (value: Tab) => {
		setTab(value)
		resetPage()
	}

	// Row actions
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
		setFetchedCart([])
	}

	const handleSaleItemRemoved = (itemId: string) => {
		setCartIds(prev => prev.filter(id => id !== itemId))
	}

	const handleClearCart = () => {
		clearCart()
		setFetchedCart([])
		setSaleOpen(false)
	}

	const handleToggleCart = (item: InventoryItemWithCategory) => {
		if (item.stockQty <= 0) return
		setCartIds(prev =>
			prev.includes(item.id)
				? prev.filter(id => id !== item.id)
				: [...prev, item.id],
		)
	}

	const handleOpenSale = () => {
		if (cartIds.length === 0) {
			toast.warning(t('toast_select_items'))
			return
		}
		setCartRefresh(n => n + 1)
		setSaleOpen(true)
	}

	// Delete (single or bulk) always asks first
	const [deleteTarget, setDeleteTarget] = useState<{
		selection: ItemSelection
		names: string[]
		count: number
	} | null>(null)
	const [isDeleting, startDelete] = useTransition()

	const confirmDelete = () => {
		if (!deleteTarget) return

		startDelete(async () => {
			const result = await deleteItems(deleteTarget.selection).catch(() => null)
			setDeleteTarget(null)

			if (result?.tooMany) {
				toast.error(t('toast_selection_too_many', { max: MAX_BULK_ITEMS }))
				return
			}
			if (!result || result.error) {
				toast.error(result?.message ?? t('label_load_error'))
				return
			}
			if (result.deleted > 0) {
				toast.success(t('toast_items_deleted', { count: result.deleted }))
			}
			if (result.skipped > 0) {
				const skippedIds = result.skippedIds
				toast.warning(t('toast_items_skipped', { count: result.skipped }), {
					action: {
						label: t('label_archive_instead'),
						onClick: () => void runArchive({ ids: skippedIds }, true),
					},
				})
			}
			selection.clear()
			refetch()
			onStatsRefresh()
		})
	}

	// Archive / restore: reversible, so it needs no confirmation, only an Undo
	const runArchive = async (
		target: ItemSelection,
		archived: boolean,
		ids?: string[],
	) => {
		const result = await archiveItems(target, archived).catch(() => null)

		if (result?.tooMany) {
			toast.error(t('toast_selection_too_many', { max: MAX_BULK_ITEMS }))
			return
		}
		if (!result || result.error) {
			toast.error(result?.message ?? t('label_load_error'))
			return
		}
		if (archived && ids) {
			setCartIds(prev => prev.filter(id => !ids.includes(id)))
		}
		toast.success(
			t(archived ? 'toast_items_archived' : 'toast_items_restored', {
				count: result.changed,
			}),
			{
				action: {
					label: t('label_undo'),
					onClick: () => void runArchive(target, !archived),
				},
			},
		)
		selection.clear()
		refetch()
		onStatsRefresh()
	}

	const handleArchiveItem = (item: InventoryItemWithCategory) =>
		runArchive({ ids: [item.id] }, !item.isArchived, [item.id])

	const handleBulkArchive = () =>
		startBulk(async () => {
			await runArchive(
				selection.toSelection(selectionFilters),
				tab !== 'archived',
			)
		})

	// Bulk actions (they work on the whole selection, not only this page)
	const handleBulkDelete = () => {
		const names = displayItems
			.filter(item => selection.isSelected(item.id))
			.map(item => item.name)
		setDeleteTarget({
			selection: selection.toSelection(selectionFilters),
			// Names are listed only when every selected item is on screen
			names: names.length === selection.count ? names : [],
			count: selection.count,
		})
	}

	const handleBulkAddToSale = () =>
		startBulk(async () => {
			const result = await fetchSelectedItems(
				selection.toSelection(selectionFilters),
				MAX_SALE_ITEMS,
			).catch(() => null)
			if (!result?.ok) {
				toast.error(t('label_load_error'))
				return
			}

			const fresh = result.items
				.filter(
					item =>
						item.stockQty > 0 && !item.isArchived && !cartIdSet.has(item.id),
				)
				.map(item => item.id)
			const room = Math.max(0, MAX_SALE_ITEMS - cartIds.length)
			const take = fresh.slice(0, room)

			setCartIds(prev => [...prev, ...take.filter(id => !prev.includes(id))])
			toast.success(t('toast_items_added_to_sale', { count: take.length }))
			if (take.length < fresh.length || result.tooMany) {
				toast.warning(t('toast_sale_basket_limit', { max: MAX_SALE_ITEMS }))
			}
			selection.clear()
		})

	const handleBulkMove = async (categoryId: string) => {
		const result = await moveItemsToCategory(
			selection.toSelection(selectionFilters),
			categoryId,
		).catch(() => null)

		if (result?.tooMany) {
			toast.error(t('toast_selection_too_many', { max: MAX_BULK_ITEMS }))
			return
		}
		if (!result || result.error) {
			toast.error(result?.message ?? t('label_load_error'))
			return
		}
		toast.success(t('toast_items_moved', { count: result.moved }))
		selection.clear()
		refetch()
	}

	const exportItems = (selectionToExport: ItemSelection, clear: boolean) =>
		startBulk(async () => {
			const result = await fetchSelectedItems(selectionToExport).catch(
				() => null,
			)
			if (!result?.ok) {
				toast.error(t('label_load_error'))
				return
			}

			const csv = itemsToCsv(result.items, {
				name: t('col_item'),
				sku: t('label_sku'),
				brand: t('label_brand'),
				category: t('label_category'),
				unit: t('col_unit'),
				cost: t('col_cost'),
				stock: t('col_stock'),
				price: t('label_sale_price'),
				margin: t('col_margin'),
			})
			downloadCsv('inventory.csv', csv)
			toast.success(t('toast_items_exported', { count: result.items.length }))
			if (clear) selection.clear()
		})

	const handleBulkExport = () =>
		exportItems(selection.toSelection(selectionFilters), true)

	const handleExportAll = () =>
		exportItems({ filters: {}, excludedIds: [] }, false)

	// The "In sale" tab lists the basket, filtered and sorted here (it has no
	// server paging); the other tabs show the server's page
	const saleItems = useMemo(() => {
		if (!isSaleTab) return EMPTY_ITEMS
		const term = foldText(searchInput.trim())
		const filtered = cartItems.filter(
			item =>
				(selectedCategory === 'all' || item.categoryId === selectedCategory) &&
				(selectedBrand === 'all' || item.brand === selectedBrand) &&
				(term === '' ||
					foldText(item.name).includes(term) ||
					foldText(item.brand ?? '').includes(term)),
		)
		const sort = sorting[0]
		if (!sort) return filtered

		const dir = sort.desc ? -1 : 1
		const key = (item: InventoryItemWithCategory) =>
			sort.id === 'name'
				? item.name.toLowerCase()
				: sort.id === 'stockQty'
					? item.stockQty
					: item.baseSalePriceUsd

		return [...filtered].sort((a, b) => {
			const x = key(a)
			const y = key(b)
			return (
				dir *
				(typeof x === 'string' && typeof y === 'string'
					? x.localeCompare(y)
					: Number(x) - Number(y))
			)
		})
	}, [
		isSaleTab,
		cartItems,
		searchInput,
		selectedCategory,
		selectedBrand,
		sorting,
	])
	const displayItems = isSaleTab ? saleItems : items

	const pageSelection =
		displayItems.length > 0 &&
		displayItems.every(i => selection.isSelected(i.id))
			? 'all'
			: displayItems.some(i => selection.isSelected(i.id))
				? 'some'
				: 'none'

	const columns = useMemo(
		() =>
			getColumns({
				onEdit: handleEdit,
				onAddStock: handleAddStock,
				onDelete: item =>
					setDeleteTarget({
						selection: { ids: [item.id] },
						names: [item.name],
						count: 1,
					}),
				onArchive: handleArchiveItem,
				onHistory: setHistoryItem,
				onAddToCart: handleToggleCart,
				cartIds: cartIdSet,
				isSelected: selection.isSelected,
				onToggleSelect: selection.setOne,
				pageSelection,
				onTogglePage: selected =>
					selection.setMany(
						displayItems.map(i => i.id),
						selected,
					),
				formatMoney,
				t,
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[cartIdSet, selection, pageSelection, displayItems, formatMoney, t],
	)

	const table = useTable({
		features: inventoryTableFeatures,
		data: displayItems,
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
			resetPage()
		},
		onPaginationChange: setPagination,
		onColumnVisibilityChange: v => {
			const newVal = typeof v === 'function' ? v(columnVisibility) : v
			setColumnVisibility(newVal)
		},
		manualPagination: true,
		pageCount: isSaleTab ? 1 : Math.ceil(totalCount / pagination.pageSize),
	})

	// Default USD amount for the calculator: sum of the basket's sale prices
	const cartTotal = cartItems.reduce((sum, r) => sum + r.baseSalePriceUsd, 0)

	const isFiltered =
		(isSaleTab ? searchInput.trim() : debouncedSearch) !== '' ||
		selectedCategory !== 'all' ||
		selectedBrand !== 'all'
	const showAttention =
		tab === 'all' && !isFiltered && (stockCounts.low > 0 || stockCounts.out > 0)
	const showSkeleton = isLoading && !isSaleTab
	const filtersHideSale = isSaleTab && saleItems.length < cartItems.length
	const tableRef = useRef<HTMLDivElement>(null)

	// "/" jumps to the search box (unless the user is typing somewhere)
	const searchRef = useRef<HTMLInputElement>(null)

	// Ctrl/Cmd + K opens the command menu (works while typing, too)
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== 'k' || event.altKey || event.shiftKey) {
				return
			}
			if (!event.metaKey && !event.ctrlKey) return
			event.preventDefault()
			setCommandOpen(open => !open)
		}
		document.addEventListener('keydown', onKeyDown)
		return () => document.removeEventListener('keydown', onKeyDown)
	}, [])
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
				return
			}
			const target = event.target
			if (
				target instanceof Element &&
				target.closest(
					'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="alertdialog"]',
				)
			) {
				return
			}
			event.preventDefault()
			searchRef.current?.focus()
		}
		document.addEventListener('keydown', onKeyDown)
		return () => document.removeEventListener('keydown', onKeyDown)
	}, [])

	return (
		<div
			className={cn(
				'space-y-4 sm:space-y-6',
				cartIds.length > 0 && 'pb-16 md:pb-0',
			)}
		>
			<InventoryHeader
				title={title}
				cartCount={cartIds.length}
				onRegisterSale={handleOpenSale}
				onAddItem={() => {
					setEditItem(null)
					setItemFormOpen(true)
				}}
				onCalculator={calculatorEnabled ? openCalculator : undefined}
				onRegion={() => setRegionOpen(true)}
				onBulkUpload={() => setBulkUploadOpen(true)}
				onSalesHistory={() => setHistoryOpen(true)}
				onExportAll={handleExportAll}
				isExporting={isBulkBusy}
				onCommandMenu={() => setCommandOpen(true)}
				onTaxonomy={() => setTaxonomyOpen(true)}
			/>

			{notice}

			<InventoryStats
				stats={stats}
				onShowLowStock={() => {
					handleTabChange('low')
					tableRef.current?.scrollIntoView({ block: 'start' })
				}}
			/>

			<InventoryInsights insights={insights} />

			{showAttention && (
				<div className='flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-amber-600/40 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-[#ebbd57]/40 dark:bg-[#ebbd57]/10 dark:text-[#ebbd57]'>
					<AlertTriangleIcon className='size-4 shrink-0' aria-hidden />
					{stockCounts.low > 0 && (
						<span className='flex items-center gap-2'>
							{t('attention_low', { count: stockCounts.low })}
							<Button
								size='sm'
								variant='outline'
								className='h-7 text-foreground'
								onClick={() => handleTabChange('low')}
							>
								{t('label_view')}
							</Button>
						</span>
					)}
					{stockCounts.out > 0 && (
						<span className='flex items-center gap-2'>
							{t('attention_out', { count: stockCounts.out })}
							<Button
								size='sm'
								variant='outline'
								className='h-7 text-foreground'
								onClick={() => handleTabChange('out')}
							>
								{t('label_view')}
							</Button>
						</span>
					)}
				</div>
			)}

			{/* Container: the table becomes stacked cards when this is narrow */}
			<div ref={tableRef} className='@container space-y-3 scroll-mt-4'>
				<SegmentedControl
					label={t('label_stock_filters')}
					value={tab}
					onChange={handleTabChange}
					className='max-w-full overflow-x-auto'
					options={[
						{
							value: 'all',
							label: t('tab_stock_all'),
							count: stockCounts.all,
						},
						{
							value: 'low',
							label: t('tab_stock_low'),
							count: stockCounts.low,
						},
						{
							value: 'out',
							label: t('tab_stock_out'),
							count: stockCounts.out,
						},
						{
							value: 'sale',
							label: t('tab_stock_in_sale'),
							count: cartIds.length,
						},
						{
							value: 'archived',
							label: t('tab_stock_archived'),
							count: stockCounts.archived,
						},
					]}
				/>

				<DataTableToolbar
					table={table}
					categories={categories}
					brands={brands}
					selectedCategory={selectedCategory}
					onCategoryChange={handleCategoryChange}
					selectedBrand={selectedBrand}
					onBrandChange={handleBrandChange}
					searchRef={searchRef}
					search={searchInput}
					onSearchChange={setSearchInput}
					sortValue={sortValueOf(sorting)}
					onSortChange={value => {
						setSorting(SORT_VALUES[value] ?? [])
						resetPage()
					}}
				/>

				{isSaleTab && filtersHideSale && (
					<p role='status' className='text-sm text-muted-foreground'>
						{t('label_sale_filtered_note', {
							shown: saleItems.length,
							total: cartItems.length,
						})}
					</p>
				)}

				{selection.count > 0 && (
					<BulkBar
						count={selection.count}
						allMatching={selection.allMatching}
						offer={
							!isSaleTab &&
							!selection.allMatching &&
							pageSelection === 'all' &&
							totalCount > displayItems.length &&
							totalCount <= MAX_BULK_ITEMS
								? {
										pageCount: displayItems.length,
										total: totalCount,
										onSelectAll: selection.selectAllMatching,
									}
								: undefined
						}
						isBusy={isBulkBusy}
						categories={categories}
						onAddToSale={handleBulkAddToSale}
						onMoveToCategory={handleBulkMove}
						showArchived={tab === 'archived'}
						onArchive={handleBulkArchive}
						onExport={handleBulkExport}
						onDelete={handleBulkDelete}
						onClear={selection.clear}
					/>
				)}

				{/* Stacked cards have no header row: select all lives here */}
				<div className='hidden items-center gap-2 px-1 @max-2xl:flex'>
					<Checkbox
						id={`${captionId}-all`}
						checked={
							pageSelection === 'all'
								? true
								: pageSelection === 'some'
									? 'indeterminate'
									: false
						}
						onCheckedChange={checked =>
							selection.setMany(
								displayItems.map(i => i.id),
								checked === true,
							)
						}
					/>
					<Label htmlFor={`${captionId}-all`} className='text-sm font-normal'>
						{t('label_select_all_page')}
					</Label>
				</div>

				{/* A keyboard-focusable, named region: the table scrolls inside it */}
				<div
					role='region'
					aria-labelledby={captionId}
					aria-busy={showSkeleton}
					tabIndex={0}
					className='max-h-[70vh] overflow-auto rounded-md border bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				>
					<table className='w-full text-sm caption-top @max-2xl:block'>
						<caption id={captionId} className='sr-only'>
							{t('label_table_caption')}
						</caption>
						<TableHeader className='@max-2xl:hidden'>
							{table.getHeaderGroups().map(headerGroup => (
								<TableRow key={headerGroup.id}>
									{headerGroup.headers.map(header => {
										const sorted = header.column.getIsSorted()
										return (
											<TableHead
												key={header.id}
												aria-sort={
													sorted === 'asc'
														? 'ascending'
														: sorted === 'desc'
															? 'descending'
															: undefined
												}
												// Opaque, so rows do not show through while scrolling
												className='sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_0_var(--border)]'
												style={{
													width:
														header.getSize() !== 150
															? header.getSize()
															: undefined,
												}}
											>
												{header.isPlaceholder ? null : (
													<table.FlexRender header={header} />
												)}
											</TableHead>
										)
									})}
								</TableRow>
							))}
						</TableHeader>
						<TableBody className='@max-2xl:block'>
							{showSkeleton ? (
								// One placeholder row per page slot
								Array.from({ length: pagination.pageSize }).map((_, i) => (
									<TableRow key={i} className='@max-2xl:block'>
										<TableCell
											colSpan={columns.length}
											className='@max-2xl:block'
										>
											<Skeleton className='h-9 w-full' aria-hidden />
										</TableCell>
									</TableRow>
								))
							) : loadError && !isSaleTab ? (
								<TableRow className='@max-2xl:block'>
									<TableCell
										colSpan={columns.length}
										className='h-32 text-center @max-2xl:block'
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
								<TableRow className='@max-2xl:block'>
									<TableCell
										colSpan={columns.length}
										className='h-32 text-center text-muted-foreground @max-2xl:block'
									>
										{isSaleTab
											? t('label_no_sale_items')
											: tab === 'archived' && !isFiltered
												? t('label_no_archived')
												: isFiltered || tab !== 'all'
													? t('label_no_items_filtered')
													: t('label_no_items')}
									</TableCell>
								</TableRow>
							) : (
								table.getRowModel().rows.map(row => (
									<TableRow
										key={row.id}
										data-state={
											selection.isSelected(row.id) ? 'selected' : undefined
										}
										className='@max-2xl:grid @max-2xl:grid-cols-[auto_1fr_auto_auto] @max-2xl:items-center @max-2xl:gap-x-2 @max-2xl:px-3 @max-2xl:py-3'
									>
										{row.getVisibleCells().map(cell => {
											const columnId = cell.column.id
											const labelKey = STACK_LABELS[columnId]
											return (
												<TableCell
													key={cell.id}
													data-label={labelKey ? t(labelKey) : undefined}
													className={cn(
														'@max-2xl:p-0 @max-2xl:whitespace-normal',
														labelKey ? STACK_METRIC : STACK_CELL[columnId],
													)}
												>
													<table.FlexRender cell={cell} />
												</TableCell>
											)
										})}
									</TableRow>
								))
							)}
						</TableBody>
					</table>
				</div>

				{!isSaleTab && (
					<DataTablePagination table={table} totalCount={totalCount} />
				)}
			</div>

			<SaleBottomBar
				count={saleOpen ? 0 : cartIds.length}
				onReview={handleOpenSale}
			/>

			{/* Dialogs */}
			<ItemFormDialog
				open={itemFormOpen}
				onOpenChange={setItemFormOpen}
				editItem={editItem}
				categoryNames={categories.map(c => c.name)}
				brandNames={brands}
				onSuccess={handleFormSuccess}
			/>

			<StockHistoryDialog
				item={historyItem}
				onClose={() => setHistoryItem(null)}
				onChanged={handleFormSuccess}
			/>

			<AddStockDialog
				open={stockDialogOpen}
				onOpenChange={setStockDialogOpen}
				item={stockItem}
				onSuccess={handleFormSuccess}
			/>

			<InventoryCommandMenu
				open={commandOpen}
				onOpenChange={setCommandOpen}
				onRegisterSale={handleOpenSale}
				onAddItem={() => {
					setEditItem(null)
					setItemFormOpen(true)
				}}
				onExportAll={handleExportAll}
				onCalculator={calculatorEnabled ? openCalculator : undefined}
				onRegion={() => setRegionOpen(true)}
				onBulkUpload={() => setBulkUploadOpen(true)}
				onSalesHistory={() => setHistoryOpen(true)}
				onTaxonomy={() => setTaxonomyOpen(true)}
				onShowTab={handleTabChange}
				onSearch={text => {
					setSearchInput(text)
					searchRef.current?.focus()
				}}
			/>

			<SalePanel
				open={saleOpen}
				onOpenChange={setSaleOpen}
				selectedItems={cartItems}
				onSuccess={handleSaleSuccess}
				onItemRemoved={handleSaleItemRemoved}
				onClearCart={handleClearCart}
			/>

			<DeleteItemsDialog
				names={deleteTarget?.names ?? null}
				count={deleteTarget?.count ?? 0}
				isPending={isDeleting}
				onConfirm={confirmDelete}
				onCancel={() => setDeleteTarget(null)}
			/>

			<BulkUploadDialog
				open={bulkUploadOpen}
				onOpenChange={setBulkUploadOpen}
				onSuccess={handleFormSuccess}
			/>

			{calculatorEnabled && (
				<ReplacementCostCalculator
					open={calcOpen}
					onOpenChange={setCalcOpen}
					exchangeRates={exchangeRates}
					defaultUsdAmount={cartTotal}
				/>
			)}

			<RegionDialog
				open={regionOpen}
				onOpenChange={setRegionOpen}
				setting={region.setting}
				detected={region.detected}
				onSave={region.onSave}
			/>

			<SalesHistoryDialog
				open={historyOpen}
				onOpenChange={open => {
					setHistoryOpen(open)
					// Drop ?sales=open so a refresh does not reopen it
					if (!open && openSales) router.replace('/dashboard/inventory')
				}}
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
