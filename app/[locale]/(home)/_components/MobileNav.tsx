'use client'

import { useRef, useState } from 'react'
import { MenuIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { SignInButton } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from '@/components/ui/sheet'
import { Link } from '@/i18n/navigation'
import { SignUpCta } from './SignUpCta'

/** Phone menu: the section links and the sign-in actions the header hides. */
export function MobileNav({ signedIn }: { signedIn: boolean }) {
	const t = useTranslations('home')
	const navbar = useTranslations('navbar')

	const [open, setOpen] = useState(false)

	const pendingHref = useRef<string | null>(null)

	// The open sheet locks page scrolling, so a plain `#anchor` click would not
	// scroll. Remember the target, close the sheet, and scroll once it is gone.
	const goTo = (href: string) => (event: React.MouseEvent) => {
		event.preventDefault()
		pendingHref.current = href
		setOpen(false)
	}

	const scrollToPending = (event: Event) => {
		const href = pendingHref.current
		pendingHref.current = null
		if (href == null) return

		// keep focus where the target is, not back on the menu button
		event.preventDefault()
		requestAnimationFrame(() => {
			const target = document.querySelector<HTMLElement>(href)
			target?.scrollIntoView()
			window.history.pushState(null, '', href)
		})
	}

	const links = [
		{ href: '#features', label: t('nav_features') },
		{ href: '#how', label: t('nav_how') },
		{ href: '#faq', label: t('nav_faq') },
	]

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				<Button
					variant='ghost'
					size='icon'
					className='md:hidden'
					aria-label={t('label_open_menu')}
				>
					<MenuIcon aria-hidden />
				</Button>
			</SheetTrigger>
			<SheetContent
				side='right'
				className='w-72'
				onCloseAutoFocus={scrollToPending}
			>
				<SheetHeader>
					<SheetTitle>{t('label_menu')}</SheetTitle>
					<SheetDescription className='sr-only'>
						{t('label_sections')}
					</SheetDescription>
				</SheetHeader>
				<nav
					aria-label={t('label_sections')}
					className='flex flex-col gap-1 px-4'
				>
					{links.map(link => (
						<a
							key={link.href}
							href={link.href}
							onClick={goTo(link.href)}
							className='flex min-h-11 items-center rounded-md px-3 text-base font-medium hover:bg-accent'
						>
							{link.label}
						</a>
					))}
				</nav>
				<div className='mt-auto flex flex-col gap-2 p-4'>
					{!signedIn && (
						<>
							<SignInButton>
								<Button variant='outline' size='lg'>
									{navbar('label_login')}
								</Button>
							</SignInButton>
							<SignUpCta>{t('label_get_started_free')}</SignUpCta>
						</>
					)}
					{signedIn && (
						<Button asChild size='lg'>
							<Link href='/dashboard'>{navbar('label_dashboard')}</Link>
						</Button>
					)}
				</div>
			</SheetContent>
		</Sheet>
	)
}
