import { getTranslations } from 'next-intl/server'
import { BrandLogo } from '@/app/[locale]/_components/BrandLogo'
import { Link } from '@/i18n/navigation'
import { getHomeDates } from './homeDates'

export async function Footer() {
	const t = await getTranslations('home')
	const navbar = await getTranslations('navbar')
	const { year } = await getHomeDates()

	const links = [
		{ href: '#features', label: t('nav_features') },
		{ href: '#how', label: t('nav_how') },
		{ href: '#faq', label: t('nav_faq') },
	]

	return (
		<footer className='border-t px-4 py-10 sm:px-6'>
			<div className='mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:gap-8'>
				<Link
					href='/'
					className='w-fit rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				>
					<BrandLogo />
				</Link>
				<nav
					aria-label={t('footer_nav')}
					className='flex flex-wrap gap-x-6 gap-y-2 text-sm md:ml-4'
				>
					{links.map(link => (
						<a
							key={link.href}
							href={link.href}
							className='inline-flex min-h-6 items-center text-muted-foreground hover:text-foreground'
						>
							{link.label}
						</a>
					))}
					<Link
						href='/sign-in'
						className='inline-flex min-h-6 items-center text-muted-foreground hover:text-foreground'
					>
						{navbar('label_login')}
					</Link>
				</nav>
				<p className='text-sm text-muted-foreground md:ml-auto'>
					{t('footer_rights', {
						year,
						name: navbar('navbar_logo_guest'),
					})}
				</p>
			</div>
		</footer>
	)
}
