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
export async function PrimaryCta({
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
