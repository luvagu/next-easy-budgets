'use client'

import { useTranslations } from 'next-intl'
import { CheckCircle2Icon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
} from '@/constants/types'
import { curencyFormatter } from '@/lib/utils'
import { EntryCard } from '../EntryCard'

/**
 * Right-hand column of the create form: what the card will look like, where it
 * will live and what comes next.
 */
export function EntryFormPreview({
	type,
	entry,
	locale,
	context,
}: {
	type: FormEntryType
	entry: SharedEntryFields
	locale: string
	/** Active entries (and their remaining / available sum) already in the section. */
	context: { count: number; amount: number }
}) {
	const t = useTranslations('forms')
	const isLoan = type === ENTRY_TYPES.LOAN

	return (
		<>
			<section aria-labelledby='entry-preview-title' className='grid gap-2'>
				<h2 id='entry-preview-title' className='text-sm font-medium'>
					{t('preview_title')}
				</h2>
				{/* Inert: a picture of the card, not a working one. */}
				<div inert aria-hidden='true'>
					<EntryCard type={type} entryData={entry} />
				</div>
			</section>

			<Card className='gap-2 rounded-md px-4 py-4 text-sm shadow-none'>
				<p className='text-muted-foreground'>
					{context.count === 0
						? t(`context_empty_${type}`)
						: t(`context_${type}`, {
								count: context.count,
								amount: curencyFormatter(context.amount, locale),
							})}
				</p>
			</Card>

			<section aria-labelledby='entry-next-title' className='grid gap-2'>
				<h2 id='entry-next-title' className='text-sm font-medium'>
					{t('next_title')}
				</h2>
				<ol className='grid gap-2 text-sm text-muted-foreground'>
					{([1, 2, 3] as const).map(step => (
						<li key={step} className='flex gap-2'>
							<CheckCircle2Icon
								className='mt-0.5 size-4 shrink-0'
								aria-hidden
							/>
							{t(`next_${isLoan ? 'loan' : 'budget'}_${step}`)}
						</li>
					))}
				</ol>
			</section>
		</>
	)
}
