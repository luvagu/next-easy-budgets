'use server'

import { headers } from 'next/headers'
import { auth } from '@clerk/nextjs/server'

/**
 * The visitor's country from the host's geo header (Vercel or Cloudflare), as
 * an ISO alpha-2 code. `null` when there is no such header (local dev, other
 * hosts) or the value is not a country.
 */
export async function getDetectedCountry() {
	const { userId } = await auth()
	if (userId == null) return null

	const list = await headers()
	const raw = list.get('x-vercel-ip-country') ?? list.get('cf-ipcountry')

	return raw && /^[A-Za-z]{2}$/.test(raw) ? raw.toUpperCase() : null
}
