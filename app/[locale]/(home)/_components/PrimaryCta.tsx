import { Suspense } from 'react'
import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { SignUpCta } from './SignUpCta'

type CtaProps = Omit<React.ComponentProps<typeof SignUpCta>, 'children'>

/**
 * Main call to action: sign up for visitors, a Dashboard link for signed-in
 * users. Decided on the server so the button is in the first paint.
 */
async function PrimaryCtaContent({
	children,
	...props
}: CtaProps & { children: React.ReactNode }) {
	const { userId } = await auth()

	if (userId == null) return <SignUpCta {...props}>{children}</SignUpCta>

	const t = await getTranslations('navbar')

	return (
		<Button asChild size={props.size} className={props.className}>
			<Link href='/dashboard'>{t('label_dashboard')}</Link>
		</Button>
	)
}

/** Request data (the session) streams in; the placeholder keeps the button's size. */
export function PrimaryCta(props: CtaProps & { children: React.ReactNode }) {
	return (
		<Suspense
			fallback={
				<Button
					size={props.size}
					variant={props.variant}
					className={props.className}
					disabled
					aria-hidden
				>
					<span className='invisible'>{props.children}</span>
				</Button>
			}
		>
			<PrimaryCtaContent {...props} />
		</Suspense>
	)
}
