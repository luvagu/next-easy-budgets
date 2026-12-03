'use client'

import { useTranslations } from 'next-intl'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
	DollarSignIcon,
	TrendingUpIcon,
	AlertTriangleIcon,
	TrophyIcon,
	BarChart3Icon,
	PackageIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUsd } from '../lib/useUsd'
import type { DashboardStats } from '../types/inventory'

const TILE = 'gap-2 px-0 py-3'
const TILE_HEAD = 'px-3 pb-0 sm:px-4'
const TILE_BODY = 'px-3 sm:px-4'
const TILE_LABEL = 'flex items-center gap-1 text-xs'
const TILE_VALUE = 'text-xl tabular-nums sm:text-2xl'

/** A number that streams in: a skeleton until the stats arrive. */
function Value({
	loading,
	children,
	className,
}: {
	loading: boolean
	children: React.ReactNode
	className?: string
}) {
	return loading ? (
		<Skeleton className={cn('h-7 w-24', className)} aria-hidden />
	) : (
		<>{children}</>
	)
}

export function InventoryStats({
	stats,
	onShowLowStock,
}: {
	/** `null` while loading. */
	stats: DashboardStats | null
	onShowLowStock: () => void
}) {
	const t = useTranslations('inventory')
	const formatMoney = useUsd()
	const loading = stats == null
	const hasLow = stats != null && stats.lowStockCount > 0

	return (
		<section
			aria-label={t('label_stats')}
			aria-busy={loading}
			className='grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4'
		>
			{/* Total Inventory Value */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<DollarSignIcon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('stat_inventory_value')}</span>
					</CardDescription>
					<CardTitle className={TILE_VALUE}>
						<Value loading={loading}>
							{formatMoney(stats?.totalInventoryValue ?? 0)}
						</Value>
					</CardTitle>
				</CardHeader>
				<CardContent className={TILE_BODY}>
					<p className='text-xs leading-tight text-muted-foreground'>
						{t('stat_inventory_value_desc')}
					</p>
				</CardContent>
			</Card>

			{/* Gross Profit MTD */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<TrendingUpIcon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('stat_gross_profit')}</span>
					</CardDescription>
					<CardTitle className={TILE_VALUE}>
						<Value loading={loading}>
							{formatMoney(stats?.grossProfitMTD ?? 0)}
						</Value>
					</CardTitle>
				</CardHeader>
				<CardContent className={cn(TILE_BODY, 'space-y-1.5')}>
					{/* Description: redundant on mobile, show only on sm+ */}
					<p className='hidden text-xs leading-tight text-muted-foreground sm:block'>
						{t('stat_gross_profit_desc')}
					</p>
					{/* 2-col grid: label above, value below, safe for any amount size */}
					<div className='grid grid-cols-2 gap-x-2 gap-y-1'>
						<div className='flex min-w-0 flex-col justify-between gap-0.5'>
							<p className='flex items-center gap-1 text-xs text-muted-foreground'>
								<PackageIcon className='size-3 shrink-0' aria-hidden />
								<span className='leading-tight'>
									{t('stat_projected_revenue')}
								</span>
							</p>
							<div className='truncate text-sm font-semibold tabular-nums'>
								<Value loading={loading} className='h-5 w-16'>
									{formatMoney(stats?.projectedRevenue ?? 0)}
								</Value>
							</div>
						</div>
						<div className='flex min-w-0 flex-col justify-between gap-0.5'>
							<p className='flex items-center gap-1 text-xs text-muted-foreground'>
								<BarChart3Icon className='size-3 shrink-0' aria-hidden />
								<span className='leading-tight'>{t('stat_total_sales')}</span>
							</p>
							<div className='truncate text-sm font-semibold tabular-nums'>
								<Value loading={loading} className='h-5 w-16'>
									{formatMoney(stats?.totalSalesAllTime ?? 0)}
								</Value>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* Low Stock: opens the Low tab */}
			<Card
				className={cn(
					TILE,
					'relative transition-colors hover:border-foreground/25 motion-reduce:transition-none',
				)}
			>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<AlertTriangleIcon
							aria-hidden
							className={cn(
								'size-3.5 shrink-0',
								hasLow && 'text-amber-700 dark:text-[#ebbd57]',
							)}
						/>
						<span className='truncate'>{t('stat_low_stock')}</span>
					</CardDescription>
					<CardTitle
						className={cn(
							TILE_VALUE,
							hasLow && 'text-amber-700 dark:text-[#ebbd57]',
						)}
					>
						<Value loading={loading} className='h-7 w-10'>
							{stats?.lowStockCount ?? 0}
						</Value>
					</CardTitle>
				</CardHeader>
				<CardContent className={TILE_BODY}>
					<p className='text-xs leading-tight text-muted-foreground'>
						{t('stat_low_stock_desc')}
					</p>
				</CardContent>
				{/* Stretched button: the whole tile is the target */}
				<button
					type='button'
					onClick={onShowLowStock}
					disabled={loading}
					aria-label={t('label_view_low_stock')}
					className='absolute inset-0 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				/>
			</Card>

			{/* Top 3 Items by Profit */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<TrophyIcon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('stat_top_items')}</span>
					</CardDescription>
				</CardHeader>
				<CardContent className={TILE_BODY}>
					{loading ? (
						<div className='space-y-1.5' aria-hidden>
							<Skeleton className='h-4 w-full' />
							<Skeleton className='h-4 w-4/5' />
						</div>
					) : stats.topItems.length > 0 ? (
						<ol className='space-y-1'>
							{stats.topItems.map((item, i) => (
								<li
									key={item.itemId ?? i}
									className='flex items-center justify-between gap-2'
								>
									<span className='truncate text-xs font-medium'>
										{i + 1}. {item.itemName}
									</span>
									<span className='shrink-0 text-xs tabular-nums text-muted-foreground'>
										{formatMoney(item.totalProfit)}
									</span>
								</li>
							))}
						</ol>
					) : (
						<p className='text-xs text-muted-foreground'>
							{t('stat_no_sales')}
						</p>
					)}
				</CardContent>
			</Card>
		</section>
	)
}
