import { PlusIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { ENTRY_TYPES, FormEntryType } from '@/constants/types'

/** Page title for a dashboard section, with the primary "Add" action for entries. */
export async function SectionHeader({
	title,
	entry,
}: {
	title: string
	/** Only budgets and loans can be created from the header. */
	entry?: FormEntryType
}) {
	const common = await getTranslations('common')
	const t = await getTranslations('dashboard')

	return (
		<div className='flex items-center justify-between gap-4'>
			<h1 className='text-2xl font-semibold sm:text-3xl'>{title}</h1>
			{entry && (
				<Button className='group' size='sm' asChild>
					<Link href={`/dashboard/${entry}/new`}>
						<span>
							{t('label_add_entry_or_item', {
								entryOrItem: common(`label_${entry}`, { count: 1 }),
							})}
						</span>
						<PlusIcon
							aria-hidden
							className='size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none'
						/>
					</Link>
				</Button>
			)}
		</div>
	)
}

export const SECTION_ENTRY = {
	budgets: ENTRY_TYPES.BUDGET,
	loans: ENTRY_TYPES.LOAN,
} as const
