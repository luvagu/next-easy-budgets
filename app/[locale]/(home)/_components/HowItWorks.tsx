import { getTranslations } from 'next-intl/server'

export async function HowItWorks() {
	const t = await getTranslations('home')

	const steps = [
		{ title: t('how_step1_title'), text: t('how_step1_text') },
		{ title: t('how_step2_title'), text: t('how_step2_text') },
		{ title: t('how_step3_title'), text: t('how_step3_text') },
	]

	return (
		<section
			id='how'
			aria-labelledby='how-title'
			className='border-y bg-muted/40 px-4 py-20 sm:px-6 sm:py-28'
		>
			<div className='mx-auto max-w-6xl'>
				<h2
					id='how-title'
					className='text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl'
				>
					{t('how_title')}
				</h2>
				<ol className='mt-12 grid gap-4 sm:mt-14 md:grid-cols-3 md:gap-6'>
					{steps.map((step, index) => (
						<li
							key={step.title}
							className='flex flex-row gap-4 rounded-2xl border bg-background p-6 md:flex-col md:gap-3 md:p-7'
						>
							<span
								aria-hidden
								className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground'
							>
								{index + 1}
							</span>
							<div className='space-y-2'>
								<h3 className='text-lg font-semibold'>{step.title}</h3>
								<p className='text-pretty text-muted-foreground'>{step.text}</p>
							</div>
						</li>
					))}
				</ol>
			</div>
		</section>
	)
}
