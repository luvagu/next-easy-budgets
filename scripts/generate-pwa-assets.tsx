/**
 * Generates the PWA / brand media from the app's existing mark (lucide
 * `HandCoins`) and the copy in `messages/`. Run it again after changing the
 * mark, the colors or the copy:
 *
 *   npx tsx scripts/generate-pwa-assets.tsx [--theme dark|light] [--out <dir>]
 *
 * `--out` defaults to the project root (writes `public/` and `app/` in place).
 * Fetches the Geist SemiBold font from Google Fonts (no other network use).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { ImageResponse } from 'next/og'
import type { ReactNode } from 'react'
import * as handCoinsModule from 'lucide-react/icons/hand-coins'
import * as walletModule from 'lucide-react/icons/wallet'
import * as listChecksModule from 'lucide-react/icons/list-checks'
import * as packageModule from 'lucide-react/icons/package'

type IconData = { node: [string, Record<string, string>][] }

/** Each icon module exports its SVG nodes as `__iconData` (not in its types). */
function iconData(module: object) {
	return (module as { __iconData: IconData }).__iconData
}

const handCoins = iconData(handCoinsModule)
const wallet = iconData(walletModule)
const listChecks = iconData(listChecksModule)
const packageIcon = iconData(packageModule)

const ROOT = resolve(__dirname, '..')

function arg(name: string, fallback: string) {
	const i = process.argv.indexOf(`--${name}`)
	return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const THEMES = {
	// The app's primary / primary-foreground tokens (globals.css)
	dark: { tile: '#171717', glyph: '#fafafa' },
	light: { tile: '#ffffff', glyph: '#171717' },
} as const

const theme = THEMES[arg('theme', 'dark') as keyof typeof THEMES]
const OUT = resolve(arg('out', ROOT))

if (theme == null) throw new Error('--theme must be dark or light')

/** A lucide icon as inline SVG (24 x 24 grid, round strokes). */
function Glyph({
	icon,
	size,
	color,
	stroke = 2,
}: {
	icon: IconData
	size: number
	color: string
	stroke?: number
}) {
	return (
		<svg
			width={size}
			height={size}
			viewBox='0 0 24 24'
			fill='none'
			stroke={color}
			strokeWidth={stroke}
			strokeLinecap='round'
			strokeLinejoin='round'
		>
			{icon.node.map(([tag, { key, ...attrs }]) =>
				tag === 'circle' ? (
					<circle key={key} {...attrs} />
				) : tag === 'rect' ? (
					<rect key={key} {...attrs} />
				) : (
					<path key={key} {...attrs} />
				),
			)}
		</svg>
	)
}

/**
 * The app icon. `radius` 0 is full-bleed (maskable, Apple: the platform
 * applies its own mask); otherwise a rounded tile with transparent corners.
 * `glyph` is the mark's share of the canvas.
 */
function Tile({
	size,
	glyph,
	radius,
	icon = handCoins,
	stroke,
}: {
	size: number
	glyph: number
	radius: number
	icon?: IconData
	stroke?: number
}) {
	return (
		<div
			style={{
				width: size,
				height: size,
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				background: theme.tile,
				borderRadius: radius * size,
			}}
		>
			<Glyph
				icon={icon}
				size={Math.round(size * glyph)}
				color={theme.glyph}
				stroke={stroke}
			/>
		</div>
	)
}

async function png(
	element: ReactNode,
	width: number,
	height = width,
	fonts?: ConstructorParameters<typeof ImageResponse>[1] extends infer O
		? O extends { fonts?: infer F }
			? F
			: never
		: never,
) {
	const response = new ImageResponse(element as React.ReactElement, {
		width,
		height,
		fonts,
	})
	return Buffer.from(await response.arrayBuffer())
}

function write(path: string, data: Buffer) {
	const target = join(OUT, path)
	mkdirSync(dirname(target), { recursive: true })
	writeFileSync(target, data)
	// eslint-disable-next-line no-console
	console.log(`wrote ${path} (${data.length} bytes)`)
}

/** Packs PNG images into one .ico (PNG-compressed entries, Vista+). */
function ico(images: { size: number; data: Buffer }[]) {
	const header = Buffer.alloc(6)
	header.writeUInt16LE(0, 0)
	header.writeUInt16LE(1, 2)
	header.writeUInt16LE(images.length, 4)

	let offset = 6 + images.length * 16
	const entries = images.map(({ size, data }) => {
		const entry = Buffer.alloc(16)
		entry.writeUInt8(size >= 256 ? 0 : size, 0)
		entry.writeUInt8(size >= 256 ? 0 : size, 1)
		entry.writeUInt8(0, 2)
		entry.writeUInt8(0, 3)
		entry.writeUInt16LE(1, 4)
		entry.writeUInt16LE(32, 6)
		entry.writeUInt32LE(data.length, 8)
		entry.writeUInt32LE(offset, 12)
		offset += data.length
		return entry
	})

	return Buffer.concat([header, ...entries, ...images.map(i => i.data)])
}

async function loadGeist(weight: number) {
	const css = await fetch(
		`https://fonts.googleapis.com/css2?family=Geist:wght@${weight}`,
		// An old user agent gets TrueType (Satori does not read woff2)
		{ headers: { 'User-Agent': 'Mozilla/4.0' } },
	).then(r => r.text())
	const url = css.match(/url\((https:[^)]+\.ttf)\)/)?.[1]
	if (url == null) throw new Error(`Geist ${weight}: no TrueType URL`)
	return fetch(url).then(r => r.arrayBuffer())
}

type Messages = {
	navbar: { navbar_logo_guest: string }
	home: {
		hero_welcome_header: string
		hero_welcome_message: string
		hero_badge: string
	}
}

function messages(locale: string): Messages {
	return JSON.parse(
		readFileSync(join(ROOT, 'messages', `${locale}.json`), 'utf8'),
	)
}

/** 1200 x 630 social card, in the app's dark palette with the hero's glow. */
function OgCard({ m }: { m: Messages }) {
	return (
		<div
			style={{
				width: '100%',
				height: '100%',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				padding: '64px 72px',
				background: '#14171d',
				backgroundImage:
					'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(232, 120, 120, 0.22), rgba(226, 170, 132, 0.12) 45%, rgba(20, 23, 29, 0) 75%)',
				color: '#eef0f3',
				fontFamily: 'Geist',
			}}
		>
			<div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
				<div
					style={{
						display: 'flex',
						borderRadius: 22,
						border: '2px solid rgba(255, 255, 255, 0.14)',
					}}
				>
					<Tile size={88} glyph={0.6} radius={0.22} />
				</div>
				<span style={{ fontSize: 44, fontWeight: 600 }}>
					{m.navbar.navbar_logo_guest}
				</span>
			</div>

			<div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
				<span
					style={{
						fontSize: 62,
						fontWeight: 600,
						lineHeight: 1.1,
						letterSpacing: -1.5,
						maxWidth: 1000,
					}}
				>
					{m.home.hero_welcome_header}
				</span>
				<span style={{ fontSize: 30, color: '#b4b8be', maxWidth: 960 }}>
					{m.home.hero_welcome_message}
				</span>
			</div>

			<div style={{ display: 'flex', gap: 14 }}>
				{m.home.hero_badge.split(' · ').map(label => (
					<span
						key={label}
						style={{
							display: 'flex',
							padding: '10px 22px',
							borderRadius: 999,
							border: '2px solid rgba(255, 255, 255, 0.14)',
							background: 'rgba(255, 255, 255, 0.05)',
							fontSize: 24,
						}}
					>
						{label}
					</span>
				))}
			</div>
		</div>
	)
}

async function main() {
	// Install icons: rounded tile ("any") and full-bleed ("maskable"; the mark
	// stays inside the 80% safe zone: 0.5 of the side, diagonal 0.71)
	for (const size of [192, 512]) {
		write(
			`public/icons/icon-${size}.png`,
			await png(<Tile size={size} glyph={0.62} radius={0.22} />, size),
		)
		write(
			`public/icons/icon-maskable-${size}.png`,
			await png(<Tile size={size} glyph={0.5} radius={0} />, size),
		)
	}

	// iOS home screen: full-bleed and opaque, iOS rounds the corners
	write(
		'app/apple-icon.png',
		await png(<Tile size={180} glyph={0.6} radius={0} />, 180),
	)

	// Manifest shortcuts: the sidebar's section icons
	const shortcuts: [string, IconData][] = [
		['budgets', wallet],
		['loans', handCoins],
		['todos', listChecks],
		['inventory', packageIcon],
	]
	for (const [name, icon] of shortcuts) {
		write(
			`public/icons/shortcut-${name}.png`,
			await png(<Tile size={96} glyph={0.56} radius={0.22} icon={icon} />, 96),
		)
	}

	// Favicon: heavier stroke so the mark survives 16 px
	const favicon = await Promise.all(
		[16, 32, 48].map(async size => ({
			size,
			data: await png(
				<Tile
					size={size}
					glyph={0.78}
					radius={0.2}
					stroke={size < 32 ? 2.6 : 2.2}
				/>,
				size,
			),
		})),
	)
	write('app/favicon.ico', ico(favicon))

	// Social cards, one per locale
	const [regular, semibold] = await Promise.all([
		loadGeist(400),
		loadGeist(600),
	])
	const fonts = [
		{
			name: 'Geist',
			data: regular,
			weight: 400 as const,
			style: 'normal' as const,
		},
		{
			name: 'Geist',
			data: semibold,
			weight: 600 as const,
			style: 'normal' as const,
		},
	]
	for (const locale of ['en', 'es']) {
		write(
			`public/og/og-${locale}.png`,
			await png(<OgCard m={messages(locale)} />, 1200, 630, fonts),
		)
	}
}

main().catch(error => {
	// eslint-disable-next-line no-console
	console.error(error)
	process.exit(1)
})
