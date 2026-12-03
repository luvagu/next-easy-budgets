import type { InventoryItemWithCategory } from '../types/inventory'

/**
 * Spreadsheets run text that starts with = + - @ as a formula, so such cells
 * get a leading apostrophe (CSV injection guard). Quotes are doubled.
 */
function csvCell(value: string | number | null | undefined) {
	if (value == null) return ''
	let text = String(value)
	if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function itemsToCsv(
	items: InventoryItemWithCategory[],
	headers: {
		name: string
		sku: string
		brand: string
		category: string
		unit: string
		cost: string
		stock: string
		price: string
		margin: string
	},
) {
	const rows: (string | number | null)[][] = [
		[
			headers.name,
			headers.sku,
			headers.brand,
			headers.category,
			headers.unit,
			headers.cost,
			headers.stock,
			headers.price,
			headers.margin,
		],
		...items.map(item => [
			item.name,
			item.sku,
			item.brand,
			item.category.name,
			item.unit,
			item.baseCostUsd,
			item.stockQty,
			item.baseSalePriceUsd,
			item.profitMarginPct,
		]),
	]

	return rows.map(row => row.map(csvCell).join(',')).join('\r\n')
}

/** Downloads text as a file (UTF-8 with BOM so Excel reads accents). */
export function downloadCsv(filename: string, csv: string) {
	const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
	const url = URL.createObjectURL(blob)
	const link = document.createElement('a')
	link.href = url
	link.download = filename
	document.body.appendChild(link)
	link.click()
	link.remove()
	URL.revokeObjectURL(url)
}
