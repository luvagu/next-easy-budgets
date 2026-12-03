import { CheckIcon } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { curencyFormatter } from '@/lib/utils'

export async function Spotlight() {
	const t = await getTranslations('home')
	const locale = await getLocale()
	const money = (value: number) => curencyFormatter(value, locale)

	const points = [
		t('spotlight_point1'),
		t('spotlight_point2'),
		t('spotlight_point3'),
	]

	// Sample installments, newest first, as in the real table.
	const rows = [
		{ name: t('sample_installment', { n: 2 }), amount: 500, balance: 4000 },
		{ name: t('sample_installment', { n: 1 }), amount: 500, balance: 4500 },
	]

	return (
		<section
			aria-labelledby='spotlight-title'
			className='px-4 py-20 sm:px-6 sm:py-28'
		>
			<div className='mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16'>
				<div className='space-y-4'>
					<h2
						id='spotlight-title'
						className='text-3xl font-bold tracking-tight text-balance sm:text-4xl'
					>
						{t('spotlight_title')}
					</h2>
					<p className='max-w-prose text-lg text-pretty text-muted-foreground'>
						{t('spotlight_text')}
					</p>
					<ul className='space-y-2 pt-2'>
						{points.map(point => (
							<li key={point} className='flex items-center gap-2'>
								<CheckIcon
									aria-hidden
									className='size-4 shrink-0 text-emerald-600 dark:text-emerald-400'
								/>
								{point}
							</li>
						))}
					</ul>
				</div>
				<div className='overflow-x-auto rounded-xl border bg-card'>
					<Table>
						<TableCaption className='sr-only'>
							{t('spotlight_table_caption')}
						</TableCaption>
						<TableHeader>
							<TableRow>
								<TableHead>{t('spotlight_col_name')}</TableHead>
								<TableHead className='text-right'>
									{t('spotlight_col_amount')}
								</TableHead>
								<TableHead className='text-right'>
									{t('spotlight_col_balance')}
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map(row => (
								<TableRow key={row.name}>
									<TableCell className='font-medium'>{row.name}</TableCell>
									<TableCell className='text-right tabular-nums'>
										{money(row.amount)}
									</TableCell>
									<TableCell className='text-right tabular-nums'>
										{money(row.balance)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
						<TableFooter>
							<TableRow>
								<TableCell>{t('spotlight_total')}</TableCell>
								<TableCell className='text-right tabular-nums'>
									{money(1000)}
								</TableCell>
								<TableCell />
							</TableRow>
						</TableFooter>
					</Table>
				</div>
			</div>
		</section>
	)
}
