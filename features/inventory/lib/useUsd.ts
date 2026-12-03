'use client'

import { useCallback } from 'react'
import { useLocale } from 'next-intl'
import { curencyFormatter } from '@/lib/utils'

/** Formats a USD amount for the active locale (1,234.50 in en, 1234,50 in es). */
export function useUsd() {
	const locale = useLocale()

	return useCallback(
		(value: number) => curencyFormatter(value, locale),
		[locale],
	)
}
