'use client'

import { useState } from 'react'
import {
	BellOffIcon,
	CheckCircle2Icon,
	SettingsIcon,
	XIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SegmentedControl } from '@/features/shared/components/SegmentedControl'
import { REMINDER_SOURCES, type ReminderSource } from '../types'
import {
	WINDOW_OPTIONS,
	type ClassifiedReminder,
	type ReminderGroup,
	type RemindersModel,
} from '../lib/reminders'
import { ReminderItemRow } from './ReminderItemRow'
import { useReminderControls, type ReminderTab } from './RemindersProvider'

const GROUPS: ReminderGroup[] = ['overdue', 'today', 'upcoming']
const TABS: ReminderTab[] = ['all', ...REMINDER_SOURCES]

/** The reminders list with tabs, or its settings. Shared by the popover and the phone sheet. */
export function RemindersPanel({
	model,
	Title,
	onClose,
	showClose,
}: {
	model: RemindersModel
	/** The heading element: a dialog title inside the phone sheet. */
	Title: React.ElementType
	onClose: () => void
	showClose: boolean
}) {
	const t = useTranslations('reminders')
	const controls = useReminderControls()
	const [showSettings, setShowSettings] = useState(false)

	if (!controls) return null
	const { settings } = controls.state
	// A source the user turned off has no tab
	const tabs = TABS.filter(
		tab =>
			(tab !== 'todo' || settings.todos) &&
			(tab !== 'invoice' || settings.invoices),
	)
	const activeTab = tabs.includes(controls.tab) ? controls.tab : 'all'

	const summary =
		model.total === 0
			? t('summary_none')
			: [
					model.overdue > 0 && t('summary_overdue', { count: model.overdue }),
					model.today > 0 && t('summary_today', { count: model.today }),
					model.total - model.overdue - model.today > 0 &&
						t('summary_upcoming', {
							count: model.total - model.overdue - model.today,
						}),
				]
					.filter(Boolean)
					.join(' · ')

	return (
		<div className='flex max-h-[min(36rem,80dvh)] min-h-0 flex-col'>
			<div className='flex items-start gap-2 border-b px-4 py-3'>
				<div className='min-w-0 flex-1'>
					<Title className='text-base leading-tight font-semibold'>
						{showSettings ? t('settings_title') : t('title')}
					</Title>
					<p className='mt-0.5 text-xs text-muted-foreground'>
						{showSettings ? t('settings_note') : summary}
					</p>
				</div>
				<Button
					variant={showSettings ? 'secondary' : 'ghost'}
					size='icon'
					className='max-md:size-11'
					aria-pressed={showSettings}
					aria-label={t('settings_title')}
					onClick={() => setShowSettings(value => !value)}
				>
					<SettingsIcon aria-hidden />
				</Button>
				{showClose && (
					<Button
						variant='ghost'
						size='icon'
						className='max-md:size-11'
						aria-label={t('action_close')}
						onClick={onClose}
					>
						<XIcon aria-hidden />
					</Button>
				)}
			</div>
			{showSettings ? (
				<SettingsView hiddenCount={model.hiddenCount} />
			) : (
				<Tabs
					value={activeTab}
					onValueChange={value => controls.setTab(value as ReminderTab)}
					className='min-h-0 flex-1 gap-0'
				>
					<div className='shrink-0 overflow-x-auto px-4 py-2'>
						<TabsList className='h-10 w-full'>
							{tabs.map(tab => (
								<TabsTrigger key={tab} value={tab} className='max-md:h-9'>
									{t(`tab_${tab}`)}
									<span className='font-mono text-xs tabular-nums'>
										{tab === 'all'
											? model.total
											: model.bySource[tab as ReminderSource].total}
									</span>
								</TabsTrigger>
							))}
						</TabsList>
					</div>
					{tabs.map(tab => (
						<TabsContent
							key={tab}
							value={tab}
							className='min-h-0 flex-1 overflow-y-auto overscroll-contain'
						>
							<ReminderList
								model={model}
								tab={tab}
								onOpen={onClose}
								windowDays={settings.windowDays}
							/>
						</TabsContent>
					))}
				</Tabs>
			)}
		</div>
	)
}

function ReminderList({
	model,
	tab,
	onOpen,
	windowDays,
}: {
	model: RemindersModel
	tab: ReminderTab
	onOpen: () => void
	windowDays: number
}) {
	const t = useTranslations('reminders')
	const router = useRouter()
	const items = model.items.filter(item => tab === 'all' || item.source === tab)
	const failed = model.failed.filter(source => tab === 'all' || source === tab)

	return (
		<div>
			{failed.map(source => (
				<div
					key={source}
					role='alert'
					className='mx-4 mb-2 flex items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm'
				>
					<span>{t('error_load', { source: t(`source_${source}`) })}</span>
					<Button
						variant='outline'
						size='sm'
						className='max-md:h-11'
						onClick={() => router.refresh()}
					>
						{t('action_retry')}
					</Button>
				</div>
			))}
			{items.length === 0
				? failed.length === 0 && (
						<div className='flex flex-col items-center gap-2 px-6 py-10 text-center'>
							{model.total === 0 && model.hiddenCount === 0 ? (
								<CheckCircle2Icon
									aria-hidden
									className='size-8 text-green-600 dark:text-green-400'
								/>
							) : (
								<BellOffIcon
									aria-hidden
									className='size-8 text-muted-foreground'
								/>
							)}
							<p className='font-medium'>{t('empty_title')}</p>
							<p className='text-sm text-muted-foreground'>
								{t('empty_text', { days: windowDays })}
							</p>
						</div>
					)
				: GROUPS.map(group => (
						<ReminderGroupSection
							key={group}
							group={group}
							items={items.filter(item => item.group === group)}
							windowDays={windowDays}
							onOpen={onOpen}
						/>
					))}
		</div>
	)
}

function ReminderGroupSection({
	group,
	items,
	windowDays,
	onOpen,
}: {
	group: ReminderGroup
	items: ClassifiedReminder[]
	windowDays: number
	onOpen: () => void
}) {
	const t = useTranslations('reminders')
	if (items.length === 0) return null

	return (
		<section aria-labelledby={`reminders-group-${group}`}>
			<h3
				id={`reminders-group-${group}`}
				className='sticky top-0 z-10 flex items-center gap-2 border-y bg-muted px-4 py-1.5 text-xs font-semibold tracking-wide text-foreground uppercase first:border-t-0'
			>
				{t(`group_${group}`, { days: windowDays })}
				<span className='font-mono tabular-nums'>{items.length}</span>
			</h3>
			<ul className='divide-y'>
				{items.map(item => (
					<ReminderItemRow key={item.key} reminder={item} onOpen={onOpen} />
				))}
			</ul>
		</section>
	)
}

function SettingsView({ hiddenCount }: { hiddenCount: number }) {
	const t = useTranslations('reminders')
	const controls = useReminderControls()
	const [denied, setDenied] = useState(false)
	if (!controls) return null
	const { settings } = controls.state
	const supported = typeof Notification !== 'undefined'

	const toggleBrowser = async (checked: boolean) => {
		if (!checked) {
			controls.updateSettings({ browserNotifications: false })
			return
		}

		const permission =
			Notification.permission === 'default'
				? await Notification.requestPermission()
				: Notification.permission
		setDenied(permission !== 'granted')
		controls.updateSettings({ browserNotifications: permission === 'granted' })
	}

	return (
		<div className='flex flex-col gap-5 overflow-y-auto overscroll-contain px-4 py-4'>
			<div className='flex flex-col gap-2'>
				<p className='text-sm font-medium'>{t('settings_window')}</p>
				<SegmentedControl
					label={t('settings_window')}
					value={
						String(settings.windowDays) as `${(typeof WINDOW_OPTIONS)[number]}`
					}
					onChange={value =>
						controls.updateSettings({
							windowDays: Number(value) as (typeof WINDOW_OPTIONS)[number],
						})
					}
					options={WINDOW_OPTIONS.map(days => ({
						value: String(days) as `${typeof days}`,
						label: t('settings_window_option', { days }),
					}))}
					className='w-fit max-md:[&_button]:h-10'
				/>
			</div>
			<div className='flex flex-col gap-3'>
				<p className='text-sm font-medium'>{t('settings_include')}</p>
				<SwitchRow
					id='reminders-todos'
					label={t('settings_todos')}
					checked={settings.todos}
					onChange={checked => controls.updateSettings({ todos: checked })}
				/>
				<SwitchRow
					id='reminders-invoices'
					label={t('settings_invoices')}
					checked={settings.invoices}
					onChange={checked => controls.updateSettings({ invoices: checked })}
				/>
			</div>
			<div className='flex flex-col gap-1'>
				<SwitchRow
					id='reminders-browser'
					label={t('settings_browser')}
					checked={settings.browserNotifications}
					disabled={!supported}
					onChange={toggleBrowser}
				/>
				<p className='text-xs text-muted-foreground'>
					{!supported
						? t('settings_browser_unsupported')
						: denied
							? t('settings_browser_denied')
							: t('settings_browser_hint')}
				</p>
			</div>
			<div className='flex items-center justify-between gap-3 border-t pt-4'>
				<p className='text-sm text-muted-foreground'>
					{t('settings_hidden', { count: hiddenCount })}
				</p>
				<Button
					variant='outline'
					size='sm'
					className='max-md:h-11'
					disabled={
						hiddenCount === 0 &&
						Object.keys(controls.state.dismissed).length === 0 &&
						Object.keys(controls.state.snoozed).length === 0
					}
					onClick={controls.restoreHidden}
				>
					{t('settings_restore')}
				</Button>
			</div>
		</div>
	)
}

function SwitchRow({
	id,
	label,
	checked,
	disabled,
	onChange,
}: {
	id: string
	label: string
	checked: boolean
	disabled?: boolean
	onChange: (checked: boolean) => void
}) {
	return (
		<div className='flex items-center justify-between gap-3'>
			<Label htmlFor={id} className='text-sm font-normal'>
				{label}
			</Label>
			<Switch
				id={id}
				checked={checked}
				disabled={disabled}
				onCheckedChange={onChange}
			/>
		</div>
	)
}
