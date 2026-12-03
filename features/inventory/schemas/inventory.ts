import { z } from 'zod'

// ─── Bulk selection (ids, or everything matching the filters) ────

/** Most items one bulk action may touch. */
export const MAX_BULK_ITEMS = 1000

const IdSchema = z.string().min(1).max(64)

export const ItemSelectionSchema = z.union([
	z.object({ ids: z.array(IdSchema).max(MAX_BULK_ITEMS) }),
	z.object({
		filters: z.object({
			categoryId: IdSchema.optional(),
			brand: z.string().max(200).optional(),
			search: z.string().max(200).optional(),
			stock: z.enum(['low', 'out']).optional(),
			archived: z.boolean().optional(),
		}),
		excludedIds: z.array(IdSchema).max(MAX_BULK_ITEMS),
	}),
])

// ─── Inventory Item (Add / Edit) ────────────────────────────────

type InventoryItemMessages = {
	required?: string
	comboFieldsTogether?: string
	comboPriceBelowCost?: string
	comboPriceAboveSale?: string
}

export const getInventoryItemSchema = ({
	required: message = 'Required',
	comboFieldsTogether = 'Both combo fields must be set together',
	comboPriceBelowCost = 'Combo price cannot be below item cost (would sell at a loss)',
	comboPriceAboveSale = 'Combo price must be less than the regular sale price (no discount)',
}: InventoryItemMessages = {}) =>
	z
		.object({
			name: z.string().min(3, message),
			brand: z.string().optional(),
			unit: z.string().min(1, message),
			baseCostUsd: z.number().positive(message),
			profitMarginPct: z.number().min(0).max(1000),
			// User-specified sale price — when present it is stored directly so that
			// the exact value the user typed is preserved without floating-point drift.
			baseSalePriceUsd: z.number().positive().optional(),
			categoryName: z.string().min(1, message),
			initialStock: z.number().int().nonnegative(),
			comboQtyThreshold: z.number().int().positive().optional(),
			comboPriceUsd: z.number().positive().optional(),
			sku: z.string().trim().max(64).optional(),
			/** Low-stock threshold of this item (blank uses the default). */
			reorderLevel: z.number().int().min(0).max(100000).optional(),
		})
		.refine(
			data => {
				const hasThreshold = data.comboQtyThreshold != null
				const hasPrice = data.comboPriceUsd != null
				return hasThreshold === hasPrice
			},
			{
				message: comboFieldsTogether,
				path: ['comboPriceUsd'],
			},
		)
		.refine(
			data => {
				if (data.comboPriceUsd == null) return true
				return data.comboPriceUsd >= data.baseCostUsd
			},
			{
				message: comboPriceBelowCost,
				path: ['comboPriceUsd'],
			},
		)
		.refine(
			data => {
				if (data.comboPriceUsd == null) return true
				const regularPrice =
					data.baseSalePriceUsd ??
					data.baseCostUsd * (1 + data.profitMarginPct / 100)
				return data.comboPriceUsd < regularPrice
			},
			{
				message: comboPriceAboveSale,
				path: ['comboPriceUsd'],
			},
		)

export type InventoryItemSchema = ReturnType<typeof getInventoryItemSchema>

// ─── Add Stock ──────────────────────────────────────────────────

export const getAddStockSchema = (message = 'Required') =>
	z.object({
		qty: z.number().int().positive(message),
		costPerUnit: z.number().positive(message),
	})

export type AddStockSchema = ReturnType<typeof getAddStockSchema>

// ─── Stock adjustment (count correction) ────────────────────────

export const getAdjustStockSchema = (message = 'Required') =>
	z.object({
		newQty: z.number().int().nonnegative(message),
		note: z.string().trim().max(200).optional(),
	})

export type AdjustStockSchema = ReturnType<typeof getAdjustStockSchema>

// ─── Register Sale (Invoice) ────────────────────────────────────

export const getSaleInvoiceSchema = (
	message = 'Required',
	minItemsMessage = 'At least one item required',
) =>
	z
		.object({
			customerName: z.string().min(1, message),
			deliveryChargeUsd: z.number().nonnegative(),
			discountType: z.enum(['pct', 'fixed']),
			discountValue: z.number().nonnegative(),
			isCreditSale: z.boolean(),
			paymentDueDate: z.date().optional(),
			items: z
				.array(
					z.object({
						itemId: z.uuid(),
						qty: z.number().int().positive(message),
					}),
				)
				.min(1, minItemsMessage),
		})
		.superRefine((data, ctx) => {
			if (data.isCreditSale && !data.paymentDueDate) {
				ctx.addIssue({
					code: 'custom',
					message,
					path: ['paymentDueDate'],
				})
			}
		})

export type SaleInvoiceSchema = ReturnType<typeof getSaleInvoiceSchema>

// ─── Bulk Upload Row ────────────────────────────────────────────

export const getBulkUploadRowSchema = (message = 'Required') =>
	z.object({
		name: z.string().min(1, message),
		brand: z.string().optional(),
		category: z.string().min(1, message),
		unit: z.string().min(1, message),
		cost: z.number().positive(message),
		stock: z.number().int().nonnegative().default(0),
		margin: z.number().min(0).max(1000).default(30),
		// NOTE: 'salePrice' is an exact parser key — never translate this in i18n dicts.
		salePrice: z.number().positive().optional(),
	})

export const getBulkUploadSchema = (message = 'Required') =>
	z.array(getBulkUploadRowSchema(message)).min(1, 'At least one row required')
