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
 * Features of the inventory table. Pagination, sorting and filtering all run on
 * the server (`manualPagination`, `manualSorting`), so a sort applies to the
 * whole list. `sortedRowModel` and `sortFns` are kept so the column sort
 * buttons keep working; the rows arrive already sorted.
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
