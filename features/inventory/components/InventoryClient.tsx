'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import { InventoryTable } from './InventoryTable'
import { getDashboardStats, getInventoryInsights } from '../actions/dashboard'
import { refreshExchangeRates } from '../actions/exchangeRates'
import { useRegionFeatures } from '../lib/useRegionFeatures'
import type { DashboardStats, InventoryInsights } from '../types/inventory'

/**
 * The table renders at once; the stats stream in (skeletons until then) and
 * the exchange rates are only fetched when the calculator is opened.
 */
export function InventoryClient({
	title,
	notice,
	openSales,
}: {
	title: string
	notice?: React.ReactNode
	/** Open the sales history on arrival (a link from the reminders). */
	openSales?: boolean
}) {
	const [stats, setStats] = useState<DashboardStats | null>(null)
	const [insights, setInsights] = useState<InventoryInsights | null>(null)
	const [rates, setRates] = useState<Record<string, number>>({})
	const [ratesRequested, setRatesRequested] = useState(false)
	const [, startTransition] = useTransition()
	const region = useRegionFeatures()
	const calculatorEnabled = region.has('replacementCost')

	const loadStats = useCallback(() => {
		startTransition(async () => {
			const [result, insightsResult] = await Promise.all([
				getDashboardStats().catch(() => null),
				getInventoryInsights().catch(() => null),
			])
			if (result) setStats(result)
			if (insightsResult) setInsights(insightsResult)
		})
	}, [])

	useEffect(() => {
		loadStats()
	}, [loadStats])

	useEffect(() => {
		// Rates are only fetched where the calculator applies
		if (!ratesRequested || !calculatorEnabled) return

		refreshExchangeRates()
			.then(result => {
				if (!result.rates) return
				setRates(
					Object.fromEntries(
						result.rates.map(rate => [rate.currencyCode, rate.rateToUsd]),
					),
				)
			})
			.catch(() => {})
	}, [ratesRequested, calculatorEnabled])

	return (
		<InventoryTable
			title={title}
			notice={notice}
			openSales={openSales}
			stats={stats}
			insights={insights}
			exchangeRates={rates}
			onNeedRates={() => setRatesRequested(true)}
			calculatorEnabled={calculatorEnabled}
			region={{
				setting: region.setting,
				detected: region.detected,
				onSave: region.setSetting,
			}}
			onStatsRefresh={loadStats}
		/>
	)
}
