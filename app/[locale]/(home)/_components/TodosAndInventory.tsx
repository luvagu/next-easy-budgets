import { AlertTriangleIcon, CheckIcon, ClockIcon, FlagIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Badge } from '@/components/ui/badge'
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

type Tone = 'red' | 'amber' | 'muted'

const TONE: Record<Tone, string> = {
	red: 'text-red-700 dark:text-[#f88684]',
	amber: 'text-amber-800 dark:text-[#ebbd57]',
	muted: 'text-muted-foreground',
}

/** Icon plus text: status is never shown by color alone. */
function Chip({
	tone,
	icon: Icon,
	children,
}: {
	tone: Tone
	icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
	children: React.ReactNode
}) {
	return (
		<span className={cn('inline-flex items-center gap-1 text-sm', TONE[tone])}>
			<Icon aria-hidden className='size-3.5' />
			{children}
		</span>
	)
}

function Points({ points }: { points: string[] }) {
	return (
		<ul className='space-y-2 pt-2'>
			{points.map(point => (
				<li key={point} className='flex items-center gap-2'>
					<CheckIcon
						aria-hidden
						className='size-4 shrink-0 text-emerald-700 dark:text-[#6dd48d]'
					/>
					{point}
				</li>
			))}
		</ul>
	)
}

/** Two product spotlights (sample data, no database): to-dos, then inventory. */
export async function TodosAndInventory() {
	const t = await getTranslations('home')

	const groups: {
		label: string
		tone: Tone
		items: {
			name: string
			tone: Tone
			icon: typeof ClockIcon
			due: string
			priority?: { label: string; tone: Tone }
		}[]
	}[] = [
		{
			label: t('todos_group_overdue'),
			tone: 'red',
			items: [
				{
					name: t('sample_todo_rent'),
					tone: 'red',
					icon: AlertTriangleIcon,
					due: t('sample_chip_overdue'),
					priority: { label: t('sample_priority_high'), tone: 'red' },
				},
			],
		},
		{
			label: t('todos_group_today'),
			tone: 'amber',
			items: [
				{
					name: t('sample_todo_bank'),
					tone: 'amber',
					icon: ClockIcon,
					due: t('sample_chip_today'),
				},
			],
		},
		{
			label: t('todos_group_later'),
			tone: 'muted',
			items: [
				{
					name: t('sample_todo_passport'),
					tone: 'muted',
					icon: ClockIcon,
					due: t('sample_chip_tomorrow'),
					priority: { label: t('sample_priority_low'), tone: 'muted' },
				},
			],
		},
	]

	const stock = [
		{
			name: t('sample_item_cola'),
			stock: 8,
			price: '$1.30',
			badge: t('inventory_badge_low'),
			tone: 'amber' as const,
		},
		{ name: t('sample_item_juice'), stock: 40, price: '$2.50' },
		{
			name: t('sample_item_notebook'),
			stock: 0,
			price: '$3.00',
			badge: t('inventory_badge_out'),
			tone: 'red' as const,
		},
	]

	return (
		<>
			<section
				aria-labelledby='todos-title'
				className='border-t bg-muted/40 px-4 py-20 sm:px-6 sm:py-28'
			>
				<div className='mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16'>
					<div className='space-y-4'>
						<h2
							id='todos-title'
							className='text-3xl font-bold tracking-tight text-balance sm:text-4xl'
						>
							{t('todos_title')}
						</h2>
						<p className='max-w-prose text-lg text-pretty text-muted-foreground'>
							{t('todos_text')}
						</p>
						<Points
							points={[t('todos_point1'), t('todos_point2'), t('todos_point3')]}
						/>
					</div>
					<figure className='rounded-xl border bg-background p-4 sm:p-5'>
						<figcaption className='sr-only'>
							{t('todos_sample_caption')}
						</figcaption>
						<div className='space-y-4'>
							{groups.map(group => (
								<div key={group.label}>
									<h3
										className={cn(
											'mb-2 text-xs font-semibold tracking-wide uppercase',
											TONE[group.tone],
										)}
									>
										{group.label}
									</h3>
									<ul className='space-y-2'>
										{group.items.map(item => (
											<li
												key={item.name}
												className='flex items-start gap-3 rounded-lg border bg-card p-3'
											>
												<span
													aria-hidden
													className='mt-0.5 size-4 shrink-0 rounded border border-input'
												/>
												<div className='min-w-0 space-y-1'>
													<p className='font-medium'>{item.name}</p>
													<div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
														{item.priority && (
															<Chip tone={item.priority.tone} icon={FlagIcon}>
																{item.priority.label}
															</Chip>
														)}
														<Chip tone={item.tone} icon={item.icon}>
															{item.due}
														</Chip>
													</div>
												</div>
											</li>
										))}
									</ul>
								</div>
							))}
						</div>
					</figure>
				</div>
			</section>

			<section
				aria-labelledby='inventory-title'
				className='px-4 py-20 sm:px-6 sm:py-28'
			>
				<div className='mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16'>
					<div className='space-y-4 lg:order-2'>
						<h2
							id='inventory-title'
							className='text-3xl font-bold tracking-tight text-balance sm:text-4xl'
						>
							{t('inventory_title')}
						</h2>
						<p className='max-w-prose text-lg text-pretty text-muted-foreground'>
							{t('inventory_text')}
						</p>
						<Points
							points={[
								t('inventory_point1'),
								t('inventory_point2'),
								t('inventory_point3'),
							]}
						/>
					</div>
					<div className='space-y-4 lg:order-1'>
						<div className='overflow-x-auto rounded-xl border bg-card'>
							<Table>
								<TableCaption className='sr-only'>
									{t('inventory_sample_caption')}
								</TableCaption>
								<TableHeader>
									<TableRow>
										<TableHead>{t('inventory_col_item')}</TableHead>
										<TableHead>{t('inventory_col_stock')}</TableHead>
										<TableHead className='text-right'>
											{t('inventory_col_price')}
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{stock.map(row => (
										<TableRow key={row.name}>
											<TableCell className='font-medium'>{row.name}</TableCell>
											<TableCell>
												<span className='inline-flex items-center gap-2 tabular-nums'>
													{row.stock}
													{row.badge && row.tone && (
														<Badge
															variant='outline'
															className={cn('gap-1', TONE[row.tone])}
														>
															{row.tone === 'red' ? (
																<AlertTriangleIcon aria-hidden />
															) : (
																<ClockIcon aria-hidden />
															)}
															{row.badge}
														</Badge>
													)}
												</span>
											</TableCell>
											<TableCell className='text-right tabular-nums'>
												{row.price}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
						<div className='rounded-xl border bg-card p-4'>
							<h3 className='mb-2 text-sm font-semibold'>
								{t('inventory_history_title')}
							</h3>
							<ul className='divide-y text-sm tabular-nums'>
								<li className='flex justify-between py-1.5'>
									<span>{t('inventory_history_recount')}</span>
									<span>+5 → 8</span>
								</li>
								<li className='flex justify-between py-1.5'>
									<span>{t('inventory_history_sale')}</span>
									<span>−4 → 3</span>
								</li>
							</ul>
						</div>
					</div>
				</div>
			</section>
		</>
	)
}
