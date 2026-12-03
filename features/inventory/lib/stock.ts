/** An item with this many units or fewer (but not zero) counts as low stock. */
export const LOW_STOCK_THRESHOLD = 5

/** Server-side stock filter: low = 1..LOW_STOCK_THRESHOLD, out = 0. */
export type StockFilter = 'low' | 'out'

export type StockCounts = { all: number; low: number; out: number }

/** Most distinct items one sale (the basket) can hold. */
export const MAX_SALE_ITEMS = 200
