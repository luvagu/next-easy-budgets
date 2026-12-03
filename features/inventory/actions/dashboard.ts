'use server'

import { auth } from '@clerk/nextjs/server'
import {
	getTotalInventoryValue,
	getGrossProfitMTD,
	getLowStockCount,
	getTopPerformingItems,
	getProjectedRevenue,
	getTotalSalesAllTime,
} from '../db/items'
import { getInventoryInsights as getInsightsDB } from '../db/insights'
import type { DashboardStats, InventoryInsights } from '../types/inventory'

export async function getDashboardStats(): Promise<DashboardStats | null> {
	const { userId } = await auth()
	if (userId == null) return null

	const [
		totalInventoryValue,
		grossProfitMTD,
		lowStockCount,
		topItems,
		projectedRevenue,
		totalSalesAllTime,
	] = await Promise.all([
		getTotalInventoryValue(userId),
		getGrossProfitMTD(userId),
		getLowStockCount(userId),
		getTopPerformingItems(userId, { limit: 3 }),
		getProjectedRevenue(userId),
		getTotalSalesAllTime(userId),
	])

	return {
		totalInventoryValue,
		grossProfitMTD,
		lowStockCount,
		topItems,
		projectedRevenue,
		totalSalesAllTime,
	}
}

export async function getInventoryInsights(): Promise<InventoryInsights | null> {
	const { userId } = await auth()
	if (userId == null) return null

	return getInsightsDB(userId)
}
