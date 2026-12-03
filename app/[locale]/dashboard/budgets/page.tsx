import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'
import { getBudgets } from '@/features/budgets/db/budgets'
import { EntriesGrid } from '@/features/shared/components/EntriesGrid'
import { NoEntries } from '@/features/shared/components/NoEntries'
import { ENTRY_TYPES } from '@/constants/types'
import { FreshOnNavigation } from '../_components/FreshOnNavigation'
import { SectionHeader, SECTION_ENTRY } from '../_components/SectionHeader'

export default async function BudgetsPage() {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const [budgets, common] = await Promise.all([
		getBudgets(userId),
		getTranslations('common'),
	])

	return (
		<FreshOnNavigation>
			<>
				<SectionHeader
					title={common('label_budget', { count: 0 })}
					entry={SECTION_ENTRY.budgets}
				/>
				{budgets.length === 0 ? (
					<NoEntries type={ENTRY_TYPES.BUDGET} />
				) : (
					<EntriesGrid type={ENTRY_TYPES.BUDGET} entriesData={budgets} />
				)}
			</>
		</FreshOnNavigation>
	)
}
