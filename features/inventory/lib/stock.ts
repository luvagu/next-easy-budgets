/** An item with this many units or fewer (but not zero) counts as low stock. */
export const LOW_STOCK_THRESHOLD = 5

/** Server-side stock filter: low = 1..LOW_STOCK_THRESHOLD, out = 0. */
export type StockFilter = 'low' | 'out'

/** The low-stock threshold of an item: its own reorder level, else the default. */
export const lowStockLevel = (item: { reorderLevel: number | null }) =>
	item.reorderLevel ?? LOW_STOCK_THRESHOLD

export type StockCounts = {
	all: number
	low: number
	out: number
	/** Archived items matching the other filters (they are not in `all`). */
	archived: number
}

/** Most distinct items one sale (the basket) can hold. */
export const MAX_SALE_ITEMS = 200
