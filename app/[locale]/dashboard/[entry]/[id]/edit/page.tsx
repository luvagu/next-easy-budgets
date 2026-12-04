import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import {
	ENTRY_TYPES,
	FormEntryType,
	EntryTabs,
	TABS,
	FormItemType,
	BudgetEntryDetails,
	LoanEntryDetails,
} from '@/constants/types'
import { LoanEntryForm } from '@/features/shared/components/forms/LoanEntryForm'
import { BudgetEntryForm } from '@/features/shared/components/forms/BudgetEntryForm'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AddItemSheetProvider } from '@/features/shared/components/AddItemSheet'
import { EntryDetailHeader } from '@/features/shared/components/EntryDetailHeader'
import { EntryItemsSection } from '@/features/shared/components/EntryItemsSection'
import { EntrySummary } from '@/features/shared/components/EntrySummary'
import { getBudget, getBudgets } from '@/features/budgets/db/budgets'
import { getLoan } from '@/features/loans/db/loans'
import { getScheduledInfo } from '@/lib/entryStatus'
import { Badge } from '@/components/ui/badge'
import { FreshOnNavigation } from '@/app/[locale]/dashboard/_components/FreshOnNavigation'

export default async function EditEntryPage({
	params,
	searchParams,
}: {
	params: Promise<{ entry: FormEntryType; id: string }>
	searchParams: Promise<{ tab?: EntryTabs }>
}) {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const { entry, id } = await params
	const { tab } = await searchParams
	const t = await getTranslations('forms')

	const isBudget = entry === ENTRY_TYPES.BUDGET
	const isLoan = entry === ENTRY_TYPES.LOAN

	if (!isBudget && !isLoan) notFound()

	const entryItem: FormItemType = isBudget
		? ENTRY_TYPES.EXPENSE
		: ENTRY_TYPES.INSTALLMENT

	const budgetData = isBudget ? await getBudget({ id, userId }) : undefined
	const loan = isLoan ? await getLoan({ id, userId }) : undefined
	// Loans with an amortization table: which installments are still scheduled
	const loanData = loan && {
		...loan,
		scheduled: getScheduledInfo(loan.loanInstallments),
	}

	const entryData = budgetData || loanData

	if (!entryData) notFound()

	// Only budgets can move items to another entry
	const entries = isBudget
		? (await getBudgets(userId)).filter(entry => entry.id !== id)
		: []

	const items = budgetData?.budgetExpenses || loanData?.loanInstallments || []
	const total = budgetData?.totalQuota ?? loanData?.totalDebt ?? 0

	// Land on the items when there are some, unless a tab was asked for.
	const activeTab = tab ?? (items.length > 0 ? TABS.ITEMS : TABS.DETAILS)

	const remaining = isBudget
		? (budgetData?.availableQuota ?? 0)
		: (loanData?.dueAmount ?? 0)

	return (
		<FreshOnNavigation>
			<AddItemSheetProvider
				entryItem={entryItem}
				parentId={id}
				remaining={remaining}
				loan={loanData}
			>
				<div className='space-y-6'>
					<EntryDetailHeader
						type={entry}
						entryData={entryData}
						itemCount={items.length}
					/>
					<EntrySummary type={entry} entryData={entryData} />
					<Tabs defaultValue={activeTab} className='gap-4'>
						<TabsList>
							<TabsTrigger value={TABS.ITEMS}>
								{t(`tab_${entry}_items`)}
								<Badge
									variant={'outline'}
									className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
								>
									{items.length}
								</Badge>
							</TabsTrigger>
							<TabsTrigger value={TABS.DETAILS}>{t('tab_details')}</TabsTrigger>
						</TabsList>
						<TabsContent value={TABS.ITEMS}>
							<EntryItemsSection
								entryItem={entryItem}
								parentId={id}
								total={total}
								items={items}
								entries={entries}
								readOnly={loanData?.isArchived}
							/>
						</TabsContent>
						<TabsContent value={TABS.DETAILS}>
							<EntryDetails budgetData={budgetData} loanData={loanData} />
						</TabsContent>
					</Tabs>
				</div>
			</AddItemSheetProvider>
		</FreshOnNavigation>
	)
}

function EntryDetails({
	budgetData,
	loanData,
}: {
	budgetData: BudgetEntryDetails | undefined
	loanData: LoanEntryDetails | undefined
}) {
	return (
		<>
			{budgetData && <BudgetEntryForm budget={budgetData} />}
			{loanData && <LoanEntryForm loan={loanData} />}
		</>
	)
}
