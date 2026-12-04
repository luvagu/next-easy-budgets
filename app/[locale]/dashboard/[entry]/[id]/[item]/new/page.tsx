import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ChevronLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
	ENTRY_TYPES,
	FormEntryItemType,
	FormEntryType,
	TABS,
} from '@/constants/types'
import { getBudget } from '@/features/budgets/db/budgets'
import { getLoan } from '@/features/loans/db/loans'
import { getScheduledInfo } from '@/lib/entryStatus'
import { EntrySummary } from '@/features/shared/components/EntrySummary'
import { EntryItemForm } from '@/features/shared/components/forms/EntryItemForm'
import { Link } from '@/i18n/navigation'
import { FreshOnNavigation } from '@/app/[locale]/dashboard/_components/FreshOnNavigation'

export default async function NewEntryItemPage({
	params,
}: {
	params: Promise<{ entry: FormEntryType; id: string; item: FormEntryItemType }>
}) {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const { entry, id, item } = await params

	const isBudget = entry === ENTRY_TYPES.BUDGET
	const isLoan = entry === ENTRY_TYPES.LOAN

	// installments belong to loans, expenses to budgets
	const expectedItem = isBudget ? ENTRY_TYPES.EXPENSE : ENTRY_TYPES.INSTALLMENT
	if ((!isBudget && !isLoan) || item !== expectedItem) notFound()

	const budget = isBudget ? await getBudget({ id, userId }) : undefined
	const loanRow = isLoan ? await getLoan({ id, userId }) : undefined
	const loan = loanRow && {
		...loanRow,
		scheduled: getScheduledInfo(loanRow.loanInstallments),
	}
	const entryData = budget || loan

	if (!entryData) notFound()

	const t = await getTranslations('forms')
	const dashboard = await getTranslations('dashboard')

	const remaining = isBudget
		? (budget?.availableQuota ?? undefined)
		: (loan?.dueAmount ?? undefined)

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
							href={`/dashboard/${entry}/${id}/edit?tab=${TABS.ITEMS}`}
							aria-label={dashboard('label_back_to_entry', {
								name: entryData.name,
							})}
						>
							<ChevronLeftIcon aria-hidden />
						</Link>
					</Button>
					<div className='min-w-0 space-y-1'>
						<h1 className='text-2xl leading-tight font-semibold tracking-tight sm:text-3xl'>
							{t(`form_create_${item}_title`)}
						</h1>
						<p className='max-w-prose text-sm text-muted-foreground'>
							{t(`form_${item}_description`)}
						</p>
					</div>
				</header>
				<EntrySummary type={entry} entryData={entryData} />
				<EntryItemForm
					parentId={id}
					entryItem={item}
					remaining={remaining}
					loan={loan}
				/>
			</div>
		</FreshOnNavigation>
	)
}
