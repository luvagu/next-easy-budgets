import { getTranslations } from 'next-intl/server'
import { PrimaryCta } from './PrimaryCta'

export async function ClosingCta() {
	const t = await getTranslations('home')

	return (
		<section
			aria-labelledby='cta-title'
			className='bg-foreground px-4 py-20 text-background sm:px-6 sm:py-28'
		>
			<div className='mx-auto flex max-w-2xl flex-col items-center gap-5 text-center'>
				<h2
					id='cta-title'
					className='text-3xl font-bold tracking-tight text-balance sm:text-5xl'
				>
					{t('cta_title')}
				</h2>
				<p className='text-lg text-background/80'>{t('cta_text')}</p>
				<PrimaryCta
					variant='secondary'
					className='mt-2 h-12 w-full rounded-xl px-7 text-base sm:w-auto'
				>
					{t('label_get_started_free')}
				</PrimaryCta>
			</div>
		</section>
	)
}
