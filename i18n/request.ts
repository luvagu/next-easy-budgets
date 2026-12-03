import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { locale as localeParam } from 'next/root-params'
import { routing } from './routing'

export default getRequestConfig(async () => {
	// Read straight from the `[locale]` route param (no request headers), so
	// pages can be prerendered with Cache Components.
	const requested = await localeParam()
	const locale = hasLocale(routing.locales, requested)
		? requested
		: routing.defaultLocale

	return {
		locale,
		messages: (await import(`@/messages/${locale}.json`)).default,
	}
})
