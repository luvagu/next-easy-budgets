import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'
import { getLoans } from '@/features/loans/db/loans'
import { AttentionStrip } from '@/features/reminders/components/AttentionStrip'
import { FreshOnNavigation } from '../_components/FreshOnNavigation'
import { SectionHeader, SECTION_ENTRY } from '../_components/SectionHeader'
import { LoansSection } from './LoansSection'

export default async function LoansPage() {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const [loans, common] = await Promise.all([
		getLoans(userId),
		getTranslations('common'),
	])

	return (
		<FreshOnNavigation>
			<>
				<SectionHeader
					title={common('label_loan', { count: 0 })}
					entry={SECTION_ENTRY.loans}
				/>
				<AttentionStrip source='loan' />
				<LoansSection loans={loans} />
			</>
		</FreshOnNavigation>
	)
}
