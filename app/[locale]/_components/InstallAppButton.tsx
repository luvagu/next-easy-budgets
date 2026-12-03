'use client'

import { useSyncExternalStore } from 'react'
import { Download, Share, SquarePlus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover'
import {
	getInstallMode,
	getServerInstallMode,
	promptInstall,
	subscribeInstall,
} from '@/lib/pwa'

/**
 * "Install app" in the dashboard header. Chrome / Edge: opens the browser's
 * own install dialog. Safari (no install API): a popover with the Share-menu
 * steps. Hidden once installed, in standalone mode, or where installing isn't
 * possible. Nothing pops up by itself, so there is nothing to dismiss.
 */
export function InstallAppButton() {
	const t = useTranslations('pwa')
	const mode = useSyncExternalStore(
		subscribeInstall,
		getInstallMode,
		getServerInstallMode,
	)

	if (mode === 'hidden') return null

	const trigger = (
		<Button
			variant='ghost'
			size='sm'
			aria-label={t('install_label')}
			onClick={
				mode === 'prompt'
					? async () => {
							if (await promptInstall()) toast.success(t('install_done'))
						}
					: undefined
			}
		>
			<Download aria-hidden />
			<span className='hidden sm:inline'>{t('install_label')}</span>
		</Button>
	)

	if (mode === 'prompt') return trigger

	return (
		<Popover>
			<PopoverTrigger asChild>{trigger}</PopoverTrigger>
			<PopoverContent align='end' className='w-72 space-y-3 text-sm'>
				<p className='font-medium'>{t('install_title')}</p>
				<p className='text-muted-foreground'>{t('install_steps_intro')}</p>
				<ol className='space-y-3'>
					<li className='flex items-start gap-3'>
						<Share className='mt-0.5 size-4 shrink-0' aria-hidden />
						<span>{t('install_step_share')}</span>
					</li>
					<li className='flex items-start gap-3'>
						<SquarePlus className='mt-0.5 size-4 shrink-0' aria-hidden />
						<span>{t('install_step_add')}</span>
					</li>
				</ol>
			</PopoverContent>
		</Popover>
	)
}
