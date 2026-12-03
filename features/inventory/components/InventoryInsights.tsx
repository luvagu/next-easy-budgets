'use client'

import { useFormatter, useTranslations } from 'next-intl'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { BarChart3Icon, PackageXIcon, PercentIcon } from 'lucide-react'
import { useUsd } from '../lib/useUsd'
import type { InventoryInsights as Insights } from '../types/inventory'

const TILE = 'gap-2 px-0 py-3'
const TILE_HEAD = 'px-3 pb-0 sm:px-4'
const TILE_BODY = 'px-3 sm:px-4'
const TILE_LABEL = 'flex items-center gap-1 text-xs'

const CHART_W = 300
const CHART_H = 56

/**
 * Sales, margin by category and dead stock. Streams in after the stats
 * (`null` = loading). Charts are drawn with SVG and have a text summary.
 */
export function InventoryInsights({ insights }: { insights: Insights | null }) {
	const t = useTranslations('inventory')
	const format = useFormatter()
	const formatMoney = useUsd()
	const loading = insights == null

	const formatDay = (date: string) =>
		format.dateTime(new Date(`${date}T00:00:00Z`), {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC',
		})

	const days = insights?.sales.days ?? []
	const maxRevenue = Math.max(0, ...days.map(day => day.revenue))
	const bestDay = days.find(day => day.revenue === maxRevenue && maxRevenue > 0)
	const barWidth = CHART_W / Math.max(days.length, 1)
	const maxMargin = Math.max(
		0,
		...(insights?.categories ?? []).map(category => category.marginPct),
	)

	return (
		<section
			aria-label={t('insights_title')}
			aria-busy={loading}
			className='grid gap-2 sm:gap-3 lg:grid-cols-3'
		>
			{/* Sales, last 30 days */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<BarChart3Icon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('insights_sales_title')}</span>
					</CardDescription>
					<CardTitle className='text-xl tabular-nums'>
						{loading ? (
							<Skeleton className='h-7 w-24' aria-hidden />
						) : (
							formatMoney(insights.sales.revenue)
						)}
					</CardTitle>
				</CardHeader>
				<CardContent className={`${TILE_BODY} space-y-1.5`}>
					{loading ? (
						<Skeleton className='h-14 w-full' aria-hidden />
					) : maxRevenue === 0 ? (
						<p className='text-xs text-muted-foreground'>
							{t('insights_sales_empty')}
						</p>
					) : (
						<>
							<svg
								role='img'
								aria-label={t('insights_sales_chart_label', {
									total: formatMoney(insights.sales.revenue),
									profit: formatMoney(insights.sales.profit),
								})}
								viewBox={`0 0 ${CHART_W} ${CHART_H}`}
								preserveAspectRatio='none'
								className='h-14 w-full'
							>
								{days.map((day, index) => {
									const height =
										day.revenue > 0
											? Math.max(3, (day.revenue / maxRevenue) * CHART_H)
											: 1.5
									return (
										<rect
											key={day.date}
											x={index * barWidth + 0.5}
											y={CHART_H - height}
											width={Math.max(barWidth - 1, 1)}
											height={height}
											rx={1}
											className={
												day.revenue > 0
													? 'fill-sky-700 dark:fill-[#4aa8dc]'
													: 'fill-muted-foreground/40'
											}
										>
											<title>
												{formatDay(day.date)}: {formatMoney(day.revenue)}
											</title>
										</rect>
									)
								})}
							</svg>
							<p className='text-xs text-muted-foreground'>
								{t('insights_sales_profit', {
									profit: formatMoney(insights.sales.profit),
								})}
								{bestDay &&
									` · ${t('insights_sales_best', {
										amount: formatMoney(bestDay.revenue),
										date: formatDay(bestDay.date),
									})}`}
							</p>
						</>
					)}
				</CardContent>
			</Card>

			{/* Margin by category */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<PercentIcon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('insights_margin_title')}</span>
					</CardDescription>
				</CardHeader>
				<CardContent className={TILE_BODY}>
					{loading ? (
						<div className='space-y-2' aria-hidden>
							<Skeleton className='h-4 w-full' />
							<Skeleton className='h-4 w-4/5' />
							<Skeleton className='h-4 w-3/5' />
						</div>
					) : insights.categories.length === 0 ? (
						<p className='text-xs text-muted-foreground'>
							{t('insights_margin_empty')}
						</p>
					) : (
						<>
							<ul className='space-y-2'>
								{insights.categories.map(category => (
									<li key={category.name} className='space-y-1'>
										<div className='flex items-baseline justify-between gap-2 text-xs'>
											<span className='truncate font-medium'>
												{category.name}
											</span>
											<span className='shrink-0 tabular-nums text-muted-foreground'>
												{format.number(category.marginPct / 100, {
													style: 'percent',
													maximumFractionDigits: 1,
												})}{' '}
												· {formatMoney(category.profit)}
											</span>
										</div>
										<div
											aria-hidden
											className='h-1.5 overflow-hidden rounded-full bg-muted'
										>
											<div
												className='h-full rounded-full bg-sky-700 dark:bg-[#4aa8dc]'
												style={{
													width: `${maxMargin > 0 ? Math.max(2, (category.marginPct / maxMargin) * 100) : 0}%`,
												}}
											/>
										</div>
									</li>
								))}
							</ul>
							<p className='mt-2 text-xs text-muted-foreground'>
								{t('insights_margin_desc')}
							</p>
						</>
					)}
				</CardContent>
			</Card>

			{/* Dead stock */}
			<Card className={TILE}>
				<CardHeader className={TILE_HEAD}>
					<CardDescription className={TILE_LABEL}>
						<PackageXIcon className='size-3.5 shrink-0' aria-hidden />
						<span className='truncate'>{t('insights_dead_title')}</span>
					</CardDescription>
					<CardTitle className='text-xl tabular-nums'>
						{loading ? (
							<Skeleton className='h-7 w-24' aria-hidden />
						) : (
							formatMoney(insights.deadStock.tiedUsd)
						)}
					</CardTitle>
				</CardHeader>
				<CardContent className={`${TILE_BODY} space-y-1.5`}>
					{loading ? (
						<div className='space-y-1.5' aria-hidden>
							<Skeleton className='h-4 w-full' />
							<Skeleton className='h-4 w-4/5' />
						</div>
					) : insights.deadStock.count === 0 ? (
						<p className='text-xs text-muted-foreground'>
							{t('insights_dead_empty', { days: insights.deadStock.days })}
						</p>
					) : (
						<>
							<p className='text-xs text-muted-foreground'>
								{t('insights_dead_desc', {
									count: insights.deadStock.count,
									days: insights.deadStock.days,
								})}
							</p>
							<ul className='space-y-1'>
								{insights.deadStock.items.map(item => (
									<li
										key={item.id}
										className='flex items-center justify-between gap-2 text-xs'
									>
										<span className='truncate font-medium'>{item.name}</span>
										<span className='shrink-0 tabular-nums text-muted-foreground'>
											{t('insights_dead_units', { count: item.stockQty })} ·{' '}
											{formatMoney(item.tiedUsd)}
										</span>
									</li>
								))}
							</ul>
						</>
					)}
				</CardContent>
			</Card>
		</section>
	)
}
