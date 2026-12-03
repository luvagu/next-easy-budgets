'use client'

import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type Theme = 'light' | 'dark' | 'system'

const noopSubscribe = () => () => {}

/**
 * Light / Dark / System menu. "System" follows the OS (and changes with it);
 * the other two pin the choice. The stored value is read only after mount, so
 * the server and the first client render agree.
 */
export function ThemeToggle() {
	const t = useTranslations('navbar')
	const { theme, resolvedTheme, setTheme } = useTheme()
	const mounted = useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	)

	const labels: Record<'light' | 'dark', string> = {
		light: t('label_theme_light'),
		dark: t('label_theme_dark'),
	}
	const current: Theme = mounted && theme != null ? (theme as Theme) : 'system'

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant='ghost' size='icon' aria-label={t('label_theme')}>
					<Sun className='h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all motion-reduce:transition-none dark:-rotate-90 dark:scale-0' />
					<Moon className='absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all motion-reduce:transition-none dark:rotate-0 dark:scale-100' />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end'>
				<DropdownMenuRadioGroup
					value={current}
					onValueChange={value => setTheme(value)}
				>
					<DropdownMenuRadioItem value='light'>
						<Sun aria-hidden />
						{labels.light}
					</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value='dark'>
						<Moon aria-hidden />
						{labels.dark}
					</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value='system'>
						<Monitor aria-hidden />
						{mounted && (resolvedTheme === 'light' || resolvedTheme === 'dark')
							? t('label_theme_system_current', {
									current: labels[resolvedTheme].toLowerCase(),
								})
							: t('label_theme_system')}
					</DropdownMenuRadioItem>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
