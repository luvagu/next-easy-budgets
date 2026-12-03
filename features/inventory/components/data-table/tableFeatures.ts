import {
	columnSizingFeature,
	columnVisibilityFeature,
	createSortedRowModel,
	rowPaginationFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	sortFn_basic,
	sortFn_datetime,
	sortFn_text,
	tableFeatures,
} from '@tanstack/react-table'

/**
 * Features of the inventory table. Pagination and filtering run on the server
 * (`manualPagination`), so only the page's rows are sorted in the browser.
 * `sortFns` lists what the `'auto'` sort resolves to.
 */
export const inventoryTableFeatures = tableFeatures({
	rowSortingFeature,
	rowPaginationFeature,
	columnVisibilityFeature,
	columnSizingFeature,
	sortedRowModel: createSortedRowModel(),
	sortFns: {
		alphanumeric: sortFn_alphanumeric,
		basic: sortFn_basic,
		datetime: sortFn_datetime,
		text: sortFn_text,
	},
})

export type InventoryTableFeatures = typeof inventoryTableFeatures
