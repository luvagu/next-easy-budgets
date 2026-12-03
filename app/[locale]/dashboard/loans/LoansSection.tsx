'use client'

import { EntriesGrid } from '@/features/shared/components/EntriesGrid'
import { EntriesSkeleton } from '@/features/shared/components/EntriesSkeleton'
import { NoEntries } from '@/features/shared/components/NoEntries'
import {
	ENTRY_TYPES,
	LoanEntryFields,
	LoanTypeTabs,
	TABS,
	UserSettings,
} from '@/constants/types'
import { useLocalStorage } from '@/hooks/useLocalStorage'

/** Remembers the last chosen Receivable | Payable segment in localStorage. */
export function LoansSection({ loans }: { loans: LoanEntryFields[] }) {
	const [settings, setSettings, , isHydrated] = useLocalStorage<UserSettings>(
		'userSettings',
		{ selectedLoanTypeTab: TABS.FOR },
	)

	if (loans.length === 0) return <NoEntries type={ENTRY_TYPES.LOAN} />

	// The stored segment is only known after hydration; show a placeholder
	// instead of flashing the wrong one.
	if (!isHydrated) return <EntriesSkeleton />

	return (
		<EntriesGrid
			type={ENTRY_TYPES.LOAN}
			entriesData={loans}
			selectedLoanTypeTab={settings.selectedLoanTypeTab}
			handleSelectedLoanTypeTab={selectedTab =>
				setSettings(prev => ({
					...prev,
					selectedLoanTypeTab: selectedTab as LoanTypeTabs,
				}))
			}
		/>
	)
}
