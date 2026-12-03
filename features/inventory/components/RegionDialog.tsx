'use client'

import { useState, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import {
	REGION_SETTINGS,
	parseRegionSetting,
	type RegionSetting,
} from '../lib/region'

/** Lets the user follow the detected country or force a region's features. */
export function RegionDialog({
	open,
	onOpenChange,
	setting,
	detected,
	onSave,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	setting: RegionSetting
	/** ISO alpha-2 code of the detected country, if any. */
	detected: string | null
	onSave: (value: RegionSetting) => Promise<void>
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-md'>
				{/* Remounted per opening so the choice starts from the saved one */}
				{open && (
					<RegionBody
						setting={setting}
						detected={detected}
						onSave={onSave}
						onDone={() => onOpenChange(false)}
					/>
				)}
			</DialogContent>
		</Dialog>
	)
}

function RegionBody({
	setting,
	detected,
	onSave,
	onDone,
}: {
	setting: RegionSetting
	detected: string | null
	onSave: (value: RegionSetting) => Promise<void>
	onDone: () => void
}) {
	const t = useTranslations('inventory')
	const locale = useLocale()
	const [value, setValue] = useState<RegionSetting>(setting)
	const [isSaving, startSaving] = useTransition()

	const countryName = (code: string) =>
		new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code

	const labels: Record<RegionSetting, { title: string; desc: string }> = {
		auto: {
			title: t('region_auto'),
			desc: detected
				? t('region_auto_detected', { country: countryName(detected) })
				: t('region_auto_unknown'),
		},
		VE: { title: countryName('VE'), desc: t('region_ve_desc') },
		other: { title: t('region_other'), desc: t('region_other_desc') },
	}

	const save = () =>
		startSaving(async () => {
			try {
				await onSave(value)
				toast.success(t('toast_region_saved'))
				onDone()
			} catch {
				toast.error(t('label_load_error'))
			}
		})

	return (
		<>
			<DialogHeader>
				<DialogTitle>{t('region_title')}</DialogTitle>
				<DialogDescription>{t('region_desc')}</DialogDescription>
			</DialogHeader>

			<RadioGroup
				value={value}
				onValueChange={next => setValue(parseRegionSetting(next))}
				aria-label={t('region_title')}
			>
				{REGION_SETTINGS.map(option => (
					<Label
						key={option}
						htmlFor={`region-${option}`}
						className='flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-foreground'
					>
						<RadioGroupItem
							id={`region-${option}`}
							value={option}
							className='mt-0.5'
						/>
						<span className='space-y-0.5'>
							<span className='block text-sm font-medium'>
								{labels[option].title}
							</span>
							<span className='block text-sm text-muted-foreground'>
								{labels[option].desc}
							</span>
						</span>
					</Label>
				))}
			</RadioGroup>

			<DialogFooter>
				<Button variant='outline' onClick={onDone} disabled={isSaving}>
					{t('label_cancel')}
				</Button>
				<Button onClick={save} disabled={isSaving || value === setting}>
					{isSaving && <Spinner aria-hidden />}
					{t('label_save')}
				</Button>
			</DialogFooter>
		</>
	)
}
