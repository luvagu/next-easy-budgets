import {
	ArchiveIcon,
	BellRingIcon,
	HandCoinsIcon,
	ListChecksIcon,
	PackageIcon,
	WalletIcon,
} from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

function Tile({
	icon: Icon,
	title,
	text,
	className,
	children,
}: {
	icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
	title: string
	text: string
	className?: string
	children?: React.ReactNode
}) {
	return (
		<article
			className={cn(
				'flex flex-col gap-3 rounded-2xl border bg-card p-6 text-card-foreground sm:p-7',
				className,
			)}
		>
			<span className='flex size-10 items-center justify-center rounded-lg bg-muted'>
				<Icon aria-hidden className='size-5' />
			</span>
			<h3 className='text-lg font-semibold sm:text-xl'>{title}</h3>
			<p className='max-w-prose text-pretty text-muted-foreground'>{text}</p>
			{children}
		</article>
	)
}

export async function Features() {
	const t = await getTranslations('home')

	return (
		<section
			id='features'
			aria-labelledby='features-title'
			className='px-4 py-20 sm:px-6 sm:py-28'
		>
			<div className='mx-auto max-w-6xl'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id='features-title'
						className='text-3xl font-bold tracking-tight text-balance sm:text-4xl'
					>
						{t('features_title')}
					</h2>
					<p className='mt-4 text-lg text-pretty text-muted-foreground'>
						{t('features_subtitle')}
					</p>
				</div>
				<div className='mt-12 grid gap-4 sm:mt-14 md:grid-cols-2 lg:grid-cols-6'>
					<Tile
						icon={WalletIcon}
						title={t('feature_budgets_title')}
						text={t('feature_budgets_text')}
						className='lg:col-span-3'
					>
						<Progress
							aria-hidden
							value={62}
							className='mt-auto h-2'
							indicatorClassName='bg-emerald-500'
						/>
					</Tile>
					<Tile
						icon={HandCoinsIcon}
						title={t('feature_loans_title')}
						text={t('feature_loans_text')}
						className='lg:col-span-3'
					/>
					<Tile
						icon={ListChecksIcon}
						title={t('feature_todos_title')}
						text={t('feature_todos_text')}
						className='lg:col-span-3'
					/>
					<Tile
						icon={PackageIcon}
						title={t('feature_inventory_title')}
						text={t('feature_inventory_text')}
						className='lg:col-span-3'
					/>
					<Tile
						icon={BellRingIcon}
						title={t('feature_attention_title')}
						text={t('feature_attention_text')}
						className='lg:col-span-3'
					/>
					<Tile
						icon={ArchiveIcon}
						title={t('feature_archive_title')}
						text={t('feature_archive_text')}
						className='lg:col-span-3'
					/>
				</div>
			</div>
		</section>
	)
}
