'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ReceiptTextIcon } from 'lucide-react'

/** Phones only: a pinned bar with the basket size and the way to the sale. */
export function SaleBottomBar({
	count,
	onReview,
}: {
	count: number
	onReview: () => void
}) {
	const t = useTranslations('inventory')

	if (count === 0) return null

	return (
		<div className='fixed inset-x-0 bottom-0 z-30 border-t bg-popover px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg md:hidden'>
			<div className='flex items-center justify-between gap-3'>
				<p className='text-sm font-medium tabular-nums'>
					{t('label_sale_bar_items', { count })}
				</p>
				<Button onClick={onReview}>
					<ReceiptTextIcon className='size-4' aria-hidden />
					{t('label_review_sale')}
				</Button>
			</div>
		</div>
	)
}
