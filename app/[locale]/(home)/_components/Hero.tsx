import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { HeroPreview } from './HeroPreview'
import { getHomeDates } from './homeDates'
import { PrimaryCta } from './PrimaryCta'

export async function Hero() {
	const t = await getTranslations('home')
	const { soonDueDate, laterDueDate } = await getHomeDates()

	return (
		<section className='relative isolate overflow-hidden bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,hsl(0,72%,65%,18%),hsl(24,62%,73%,12%)_45%,transparent_75%)] px-4 pt-16 sm:px-6 sm:pt-24'>
			<div className='mx-auto flex max-w-4xl flex-col items-center text-center'>
				<p className='mb-5 rounded-full border bg-background/60 px-3.5 py-1.5 text-sm font-medium text-muted-foreground'>
					{t('hero_badge')}
				</p>
				<h1 className='text-4xl font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl'>
					{t('hero_welcome_header')}
				</h1>
				<p className='mt-6 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl'>
					{t('hero_welcome_message')}
				</p>
				<div className='mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row'>
					<PrimaryCta className='h-12 rounded-xl px-7 text-base'>
						{t('label_get_started_free')}
					</PrimaryCta>
					<Button
						asChild
						variant='outline'
						size='lg'
						className='h-12 rounded-xl px-7 text-base'
					>
						<a href='#how'>{t('label_see_how')}</a>
					</Button>
				</div>
				<p className='mt-4 text-sm text-muted-foreground'>{t('hero_note')}</p>
			</div>
			<div className='mt-14 sm:mt-16'>
				{/* Its cards read the current time on the client: stream them in */}
				<Suspense
					fallback={<div aria-hidden className='mx-auto h-72 max-w-5xl' />}
				>
					<HeroPreview soonDueDate={soonDueDate} laterDueDate={laterDueDate} />
				</Suspense>
			</div>
		</section>
	)
}
