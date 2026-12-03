import { ChevronRightIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

export async function Faq() {
	const t = await getTranslations('home')

	const items = [1, 2, 3, 4, 5, 6, 7].map(n => ({
		question: t(`faq_q${n}` as 'faq_q1'),
		answer: t(`faq_a${n}` as 'faq_a1'),
	}))

	return (
		<section
			id='faq'
			aria-labelledby='faq-title'
			className='border-t bg-muted/40 px-4 py-20 sm:px-6 sm:py-28'
		>
			<div className='mx-auto max-w-3xl'>
				<h2
					id='faq-title'
					className='text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl'
				>
					{t('faq_title')}
				</h2>
				{/* Independent <details> (not exclusive); styling lives in globals.css (.faq). */}
				<div
					role='group'
					aria-label={t('faq_label')}
					className='faq mt-12 border-t'
				>
					{items.map((item, index) => (
						<details
							key={item.question}
							open={index === 0}
							className='group border-b'
						>
							<summary className='flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-sm py-3 text-base font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-lg [&::-webkit-details-marker]:hidden'>
								<ChevronRightIcon
									aria-hidden
									className='size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none'
								/>
								{item.question}
							</summary>
							<p className='pb-5 pl-7 text-pretty text-muted-foreground'>
								{item.answer}
							</p>
						</details>
					))}
				</div>
			</div>
		</section>
	)
}
