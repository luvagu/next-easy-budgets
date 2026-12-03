import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ChevronLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { ENTRY_TYPES, FormEntryType } from '@/constants/types'
import { getBudgets } from '@/features/budgets/db/budgets'
import { getLoans } from '@/features/loans/db/loans'
import { BudgetEntryForm } from '@/features/shared/components/forms/BudgetEntryForm'
import { LoanEntryForm } from '@/features/shared/components/forms/LoanEntryForm'
import { FreshOnNavigation } from '@/app/[locale]/dashboard/_components/FreshOnNavigation'

export default async function NewEntryPage({
	params,
}: {
	params: Promise<{ entry: FormEntryType }>
}) {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const { entry } = await params
	const [t, dashboard, common] = await Promise.all([
		getTranslations('forms'),
		getTranslations('dashboard'),
		getTranslations('common'),
	])

	const isBudget = entry === ENTRY_TYPES.BUDGET
	const isLoan = entry === ENTRY_TYPES.LOAN

	if (!isBudget && !isLoan) notFound()

	const listHref = isBudget ? '/dashboard/budgets' : '/dashboard/loans'

	// What the section already holds, shown next to the preview.
	const context = isBudget
		? summarize(await getBudgets(userId), b => b.availableQuota)
		: summarize(await getLoans(userId), l => l.dueAmount)

	return (
		<FreshOnNavigation>
			<div className='space-y-6'>
				<header className='flex items-start gap-3'>
					<Button
						asChild
						size='icon'
						variant='outline'
						className='mt-0.5 size-9 shrink-0 rounded-full'
					>
						<Link
							href={listHref}
							aria-label={dashboard('label_back_to_list', {
								entries: common(`label_${entry}`, { count: 2 }).toLowerCase(),
							})}
						>
							<ChevronLeftIcon aria-hidden />
						</Link>
					</Button>
					<div className='space-y-1'>
						<h1 className='text-2xl leading-tight font-semibold tracking-tight sm:text-3xl'>
							{t(`form_create_${entry}_title`)}
						</h1>
						<p className='max-w-prose text-sm text-muted-foreground'>
							{t(`form_${entry}_description`)}
						</p>
					</div>
				</header>
				{isBudget && <BudgetEntryForm context={context} />}
				{isLoan && <LoanEntryForm context={context} />}
			</div>
		</FreshOnNavigation>
	)
}

/** Count and summed amount of the active (not archived) entries. */
function summarize<T extends { isArchived: boolean }>(
	entries: T[],
	amount: (entry: T) => number | null,
) {
	const active = entries.filter(entry => !entry.isArchived)

	return {
		count: active.length,
		amount: active.reduce((sum, entry) => sum + (amount(entry) ?? 0), 0),
	}
}
