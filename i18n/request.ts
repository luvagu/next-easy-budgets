import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { locale as localeParam } from 'next/root-params'
import { routing } from './routing'

/**
 * Pages read the locale from the `[locale]` route param (no request headers),
 * so they can be prerendered with Cache Components. Server Actions have no
 * route, where root params throw; there next-intl's request locale (set by the
 * proxy from the URL) is used instead.
 */
async function getLocaleFromRoute() {
	try {
		return await localeParam()
	} catch {
		return undefined
	}
}

export default getRequestConfig(async ({ requestLocale }) => {
	const requested = (await getLocaleFromRoute()) ?? (await requestLocale)
	const locale = hasLocale(routing.locales, requested)
		? requested
		: routing.defaultLocale

	return {
		locale,
		messages: (await import(`@/messages/${locale}.json`)).default,
	}
})
