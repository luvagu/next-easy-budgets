'use client'

import { useLocale, useTranslations } from 'next-intl'
import { SharedEntryFields } from '@/constants/types'
import { EntriesKpiRow, Kpi } from '@/features/shared/components/EntriesKpiRow'
import { EntryCard } from '@/features/shared/components/EntryCard'
import { getProgressPercent } from '@/lib/entryStatus'
import { curencyFormatter } from '@/lib/utils'

/**
 * The real dashboard KPI row and loan cards with sample data. The whole thing
 * is `inert`, so it cannot be focused or clicked and is skipped by screen
 * readers; the figure's label describes it instead.
 */
export function HeroPreview({
	soonDueDate,
	laterDueDate,
}: {
	soonDueDate: string
	laterDueDate: string
}) {
	const t = useTranslations('dashboard')
	const home = useTranslations('home')
	const common = useTranslations('common')
	const locale = useLocale()

	const money = (value: number) => curencyFormatter(value, locale)

	const loans: SharedEntryFields[] = [
		{
			id: 'sample-car',
			name: home('sample_loan_car'),
			totalDebt: 5000,
			installmensTotal: 1000,
			dueAmount: 4000,
			dueDate: laterDueDate,
			isAgainst: true,
			bgColor: 'blue',
		},
		{
			id: 'sample-phone',
			name: home('sample_loan_phone'),
			totalDebt: 800,
			installmensTotal: 0,
			dueAmount: 800,
			dueDate: soonDueDate,
			isAgainst: true,
			bgColor: 'orange',
		},
		{
			id: 'sample-home',
			name: home('sample_loan_home'),
			totalDebt: 12000,
			installmensTotal: 12000,
			dueAmount: 0,
			dueDate: null,
			isAgainst: true,
			bgColor: 'emerald',
		},
	]

	const totalDebt = loans.reduce((sum, loan) => sum + (loan.totalDebt ?? 0), 0)
	const paid = loans.reduce(
		(sum, loan) => sum + (loan.installmensTotal ?? 0),
		0,
	)
	const remaining = loans.reduce((sum, loan) => sum + (loan.dueAmount ?? 0), 0)

	const kpis: Kpi[] = [
		{
			key: 'total',
			label: t('label_kpi_total_debt'),
			value: money(totalDebt),
			hint: t('hint_loans_count', { count: loans.length }),
		},
		{
			key: 'paid',
			label: t('label_kpi_paid'),
			value: money(paid),
			hint: t('hint_percent_of_total', {
				percent: Math.round(getProgressPercent(paid, totalDebt)),
			}),
			tone: 'success',
		},
		{
			key: 'remaining',
			label: t('label_kpi_remaining'),
			value: money(remaining),
		},
		{
			key: 'attention',
			label: t('label_kpi_needs_attention'),
			value: '1',
			hint: t('hint_attention_loans', { overdue: 0, soon: 1 }),
			tone: 'warning',
		},
	]

	return (
		<figure
			aria-label={home('preview_label')}
			className='relative mx-auto w-full max-w-5xl overflow-hidden rounded-t-xl border border-b-0 bg-background text-left shadow-2xl shadow-black/5 [mask-image:linear-gradient(to_bottom,black_72%,transparent)]'
		>
			<div
				aria-hidden
				className='flex h-10 items-center gap-1.5 border-b bg-muted/60 px-4'
			>
				<span className='size-2.5 rounded-full bg-muted-foreground/30' />
				<span className='size-2.5 rounded-full bg-muted-foreground/30' />
				<span className='size-2.5 rounded-full bg-muted-foreground/30' />
				<span className='ml-3 text-xs text-muted-foreground'>
					{home('preview_sample')}
				</span>
			</div>
			<div inert className='flex min-h-[26rem] select-none'>
				<div className='hidden w-44 shrink-0 flex-col gap-2 border-r p-4 md:flex'>
					<div className='h-8 rounded-md bg-accent' />
					<div className='h-8 rounded-md bg-muted/60' />
					<div className='h-8 rounded-md bg-muted/60' />
					<div className='h-8 rounded-md bg-muted/60' />
				</div>
				<div className='flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6'>
					<p className='text-2xl font-semibold tracking-tight'>
						{common('label_loan', { count: 0 })}
					</p>
					<EntriesKpiRow items={kpis} />
					<div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
						{loans.map((loan, index) => (
							<div
								key={loan.id}
								className={
									index === 2
										? 'hidden lg:block'
										: index === 1
											? 'hidden sm:block'
											: undefined
								}
							>
								<EntryCard type='loan' entryData={loan} />
							</div>
						))}
					</div>
				</div>
			</div>
		</figure>
	)
}
