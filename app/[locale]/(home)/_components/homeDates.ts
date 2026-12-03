import { cacheLife } from 'next/cache'
import { addDaysToToday } from '@/lib/dates'

/**
 * Sample due dates and the current year for the landing page. They depend on
 * today's date, so they are cached for a few hours instead of being read
 * during the static prerender.
 */
export async function getHomeDates() {
	'use cache'
	cacheLife('hours')

	return {
		year: new Date().getFullYear(),
		soonDueDate: addDaysToToday(5),
		laterDueDate: addDaysToToday(32),
	}
}
