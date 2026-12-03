import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const nextConfig: NextConfig = {
	/* config options here */
	typedRoutes: true,
	cacheComponents: true,
	partialPrefetching: true,
	async headers() {
		return [
			{
				// The browser must always check for a new service worker, and the
				// worker may only load its own scripts.
				source: '/sw.js',
				headers: [
					{
						key: 'Content-Type',
						value: 'application/javascript; charset=utf-8',
					},
					{
						key: 'Cache-Control',
						value: 'no-cache, no-store, must-revalidate',
					},
					{
						key: 'Content-Security-Policy',
						value: "default-src 'self'; script-src 'self'",
					},
				],
			},
		]
	},
	experimental: {
		// Do NOT enable `useOffline`: it keeps failed Server Actions pending and
		// re-sends them when the network returns, which would replay financial
		// changes the user never confirmed. (This is a PWA security rule.)
		staleTimes: {
			dynamic: 0,
		},
		serverActions: {
			allowedOrigins: [
				'localhost:3000', // Your local development origin
				'*.devtunnels.ms', // The x-forwarded-host from your dev tunnel
				// Add any other origins your application might use, e.g., production domains
			],
		},
	},
}

const withNextIntl = createNextIntlPlugin()

export default withNextIntl(nextConfig)
