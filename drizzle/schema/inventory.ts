import { relations, sql } from 'drizzle-orm'
import {
	boolean,
	check,
	index,
	integer,
	pgTable,
	real,
	serial,
	text,
	timestamp,
	unique,
	uuid,
} from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from '../schemaHelpers'
import { LoansTable } from './loans'

// ─── INVENTORY CATEGORIES ────────────────────────────────────────

export const InventoryCategoriesTable = pgTable(
	'inventory_categories',
	{
		id,
		clerkUserId: text('clerk_user_id').notNull(),
		name: text('name').notNull(),
		createdAt,
		updatedAt,
	},
	table => [
		index('inventory_categories.clerk_user_id_index').on(table.clerkUserId),
		unique('inventory_categories.user_name_unique').on(
			table.clerkUserId,
			table.name,
		),
	],
)

// ─── INVENTORY ITEMS ─────────────────────────────────────────────

export const InventoryItemsTable = pgTable(
	'inventory_items',
	{
		id,
		clerkUserId: text('clerk_user_id').notNull(),
		categoryId: uuid('category_id')
			.notNull()
			.references(() => InventoryCategoriesTable.id, { onDelete: 'restrict' }),
		name: text('name').notNull(),
		brand: text('brand'),
		unit: text('unit').notNull(),
		baseCostUsd: real('base_cost_usd').notNull(),
		profitMarginPct: real('profit_margin_pct').notNull(),
		baseSalePriceUsd: real('base_sale_price_usd').notNull(),
		stockQty: integer('stock_qty').notNull().default(0),
		comboQtyThreshold: integer('combo_qty_threshold'),
		comboPriceUsd: real('combo_price_usd'),
		/** Optional stock keeping unit, unique per user when set. */
		sku: text('sku'),
		/** Low-stock threshold of this item; null uses the default (5). */
		reorderLevel: integer('reorder_level'),
		/** Hidden from the list but kept (items with sales cannot be deleted). */
		isArchived: boolean('is_archived').notNull().default(false),
		createdAt,
		updatedAt,
	},
	table => [
		index('inventory_items.clerk_user_id_index').on(table.clerkUserId),
		index('inventory_items.category_id_index').on(table.categoryId),
		unique('inventory_items.user_name_brand_unique').on(
			table.clerkUserId,
			table.name,
			table.brand,
		),
		unique('inventory_items.user_sku_unique').on(table.clerkUserId, table.sku),
		check(
			'inventory_items.stock_qty_non_negative',
			sql`${table.stockQty} >= 0`,
		),
	],
)

// ─── SALES INVOICES ──────────────────────────────────────────────

export const SalesInvoicesTable = pgTable(
	'sales_invoices',
	{
		id,
		invoiceNumber: serial('invoice_number').notNull(),
		clerkUserId: text('clerk_user_id').notNull(),
		customerName: text('customer_name').notNull(),
		subtotalUsd: real('subtotal_usd').notNull(),
		deliveryChargeUsd: real('delivery_charge_usd').notNull().default(0),
		discountType: text('discount_type').$type<'pct' | 'fixed'>(),
		discountAmountUsd: real('discount_amount_usd').notNull().default(0),
		totalAmountUsd: real('total_amount_usd').notNull(),
		loanId: uuid('loan_id').references(() => LoansTable.id, {
			onDelete: 'set null',
		}),
		status: text('status')
			.$type<'completed' | 'partial_refund' | 'cancelled'>()
			.notNull()
			.default('completed'),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		createdAt,
	},
	table => [index('sales_invoices.clerk_user_id_index').on(table.clerkUserId)],
)

// ─── SALE LINE ITEMS ─────────────────────────────────────────────

export const SaleLineItemsTable = pgTable(
	'sale_line_items',
	{
		id,
		invoiceId: uuid('invoice_id')
			.notNull()
			.references(() => SalesInvoicesTable.id, { onDelete: 'cascade' }),
		itemId: uuid('item_id').references(() => InventoryItemsTable.id, {
			onDelete: 'restrict',
		}),
		qty: integer('qty').notNull(),
		refundedQty: integer('refunded_qty').notNull().default(0),
		snapshotUnitCostUsd: real('snapshot_unit_cost_usd').notNull(),
		snapshotSalePriceUsd: real('snapshot_sale_price_usd').notNull(),
		lineTotalUsd: real('line_total_usd').notNull(),
		lineProfitUsd: real('line_profit_usd').notNull(),
	},
	table => [
		index('sale_line_items.invoice_id_index').on(table.invoiceId),
		index('sale_line_items.item_id_index').on(table.itemId),
	],
)

// ─── INVENTORY MOVEMENTS (stock history) ─────────────────────────

export type InventoryMovementReason =
	| 'opening'
	| 'sale'
	| 'refund'
	| 'cancellation'
	| 'restock'
	| 'adjustment'
	| 'import'

export const InventoryMovementsTable = pgTable(
	'inventory_movements',
	{
		id,
		clerkUserId: text('clerk_user_id').notNull(),
		itemId: uuid('item_id')
			.notNull()
			.references(() => InventoryItemsTable.id, { onDelete: 'cascade' }),
		/** Units added (positive) or removed (negative). */
		delta: integer('delta').notNull(),
		/** Stock right after this movement. */
		stockAfter: integer('stock_after').notNull(),
		reason: text('reason').$type<InventoryMovementReason>().notNull(),
		note: text('note'),
		invoiceId: uuid('invoice_id').references(() => SalesInvoicesTable.id, {
			onDelete: 'set null',
		}),
		createdAt,
	},
	table => [
		index('inventory_movements.clerk_user_id_index').on(table.clerkUserId),
		index('inventory_movements.item_created_index').on(
			table.itemId,
			table.createdAt,
		),
	],
)

// ─── EXCHANGE RATES CACHE (Global — no clerkUserId) ──────────────

export const ExchangeRatesCacheTable = pgTable('exchange_rates_cache', {
	currencyCode: text('currency_code').primaryKey(),
	rateToUsd: real('rate_to_usd').notNull(),
	lastFetchedAt: timestamp('last_fetched_at', { withTimezone: true })
		.notNull()
		.defaultNow(),
})

// ─── RELATIONS ───────────────────────────────────────────────────

export const inventoryCategoriesRelations = relations(
	InventoryCategoriesTable,
	({ many }) => ({
		items: many(InventoryItemsTable),
	}),
)

export const inventoryItemsRelations = relations(
	InventoryItemsTable,
	({ one, many }) => ({
		category: one(InventoryCategoriesTable, {
			fields: [InventoryItemsTable.categoryId],
			references: [InventoryCategoriesTable.id],
		}),
		saleLineItems: many(SaleLineItemsTable),
		movements: many(InventoryMovementsTable),
	}),
)

export const inventoryMovementsRelations = relations(
	InventoryMovementsTable,
	({ one }) => ({
		item: one(InventoryItemsTable, {
			fields: [InventoryMovementsTable.itemId],
			references: [InventoryItemsTable.id],
		}),
	}),
)

export const salesInvoicesRelations = relations(
	SalesInvoicesTable,
	({ one, many }) => ({
		loan: one(LoansTable, {
			fields: [SalesInvoicesTable.loanId],
			references: [LoansTable.id],
		}),
		lineItems: many(SaleLineItemsTable),
	}),
)

export const saleLineItemsRelations = relations(
	SaleLineItemsTable,
	({ one }) => ({
		invoice: one(SalesInvoicesTable, {
			fields: [SaleLineItemsTable.invoiceId],
			references: [SalesInvoicesTable.id],
		}),
		item: one(InventoryItemsTable, {
			fields: [SaleLineItemsTable.itemId],
			references: [InventoryItemsTable.id],
		}),
	}),
)
