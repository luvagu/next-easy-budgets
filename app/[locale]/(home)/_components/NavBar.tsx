import { BrandLogo } from '@/app/[locale]/_components/BrandLogo'
import { LocaleSwitcher } from '@/app/[locale]/_components/LocaleSwitcher'
import { ThemeToggle } from '@/app/[locale]/_components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { auth } from '@clerk/nextjs/server'
import { SignInButton } from '@clerk/nextjs'
import { getTranslations } from 'next-intl/server'
import { MobileNav } from './MobileNav'
import { SignUpCta } from './SignUpCta'

export async function NavBar() {
	const { userId } = await auth()
	const signedIn = userId != null
	const t = await getTranslations('navbar')
	const home = await getTranslations('home')

	const links = [
		{ href: '#features', label: home('nav_features') },
		{ href: '#how', label: home('nav_how') },
		{ href: '#faq', label: home('nav_faq') },
	]

	return (
		<header className='sticky top-0 z-30 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70'>
			<div className='mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6'>
				<Link
					href='/'
					className='mr-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
				>
					<BrandLogo />
				</Link>
				<nav
					aria-label={home('label_sections')}
					className='hidden items-center gap-1 md:flex'
				>
					{links.map(link => (
						<a
							key={link.href}
							href={link.href}
							className='rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none'
						>
							{link.label}
						</a>
					))}
				</nav>
				<div className='ml-auto flex items-center gap-1'>
					<LocaleSwitcher />
					<ThemeToggle />
					{!signedIn && (
						<>
							<SignInButton>
								<Button
									variant='ghost'
									className='hidden cursor-pointer sm:inline-flex'
								>
									{t('label_login')}
								</Button>
							</SignInButton>
							<SignUpCta
								className='ml-1 hidden sm:inline-flex'
								showArrow={false}
								size='default'
							>
								{home('label_get_started_free')}
							</SignUpCta>
						</>
					)}
					{signedIn && (
						<Button asChild variant='ghost'>
							<Link href='/dashboard'>{t('label_dashboard')}</Link>
						</Button>
					)}
					<MobileNav signedIn={signedIn} />
				</div>
			</div>
		</header>
	)
}
