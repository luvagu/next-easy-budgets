import type {
	InventoryCategoriesTable,
	InventoryItemsTable,
	SaleLineItemsTable,
	SalesInvoicesTable,
} from '@/drizzle/schema'

export type InventoryCategory = typeof InventoryCategoriesTable.$inferSelect

export type InventoryItem = typeof InventoryItemsTable.$inferSelect

export type InventoryItemWithCategory = InventoryItem & {
	category: InventoryCategory
}

export type SalesInvoice = typeof SalesInvoicesTable.$inferSelect

export type SaleLineItem = typeof SaleLineItemsTable.$inferSelect

export type SaleLineItemWithItem = SaleLineItem & {
	item: { name: string; brand: string | null } | null
}

export type InvoiceWithLineItems = SalesInvoice & {
	lineItems: SaleLineItemWithItem[]
	loan: { id: string; name: string } | null
}

export type DashboardStats = {
	totalInventoryValue: number
	grossProfitMTD: number
	projectedRevenue: number
	totalSalesAllTime: number
	lowStockCount: number
	topItems: {
		itemId: string | null
		itemName: string
		totalProfit: number
		totalSold: number
	}[]
}

export type InventoryInsights = {
	sales: {
		/** One entry per UTC day, oldest first (zero when nothing sold). */
		days: { date: string; revenue: number; profit: number }[]
		revenue: number
		profit: number
	}
	/** Realised margin per category over all sales, best profit first. */
	categories: {
		name: string
		revenue: number
		profit: number
		marginPct: number
	}[]
	/** In stock but not sold for `days` days. */
	deadStock: {
		days: number
		count: number
		tiedUsd: number
		items: { id: string; name: string; stockQty: number; tiedUsd: number }[]
	}
}

export type BulkUploadRowResolution =
	| { action: 'create' }
	| { action: 'merge'; mergeWithItemId: string }
	| { action: 'skip' }

export type BulkUploadValidationResult = {
	rowIndex: number
	status: 'new' | 'exact_match' | 'fuzzy_match' | 'error'
	exactMatch?: InventoryItem
	fuzzyMatches?: InventoryItem[]
	error?: string
}
