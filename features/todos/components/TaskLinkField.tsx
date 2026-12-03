'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronsUpDownIcon, XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from '@/components/ui/command'
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover'
import { SegmentedControl } from '@/features/shared/components/SegmentedControl'
import { searchLinkTargets, type LinkOption } from '../actions/links'
import { LINK_TYPES, type LinkType, type TodoLink } from '../lib/links'

type TypeChoice = LinkType | 'none'

/**
 * Pick the loan, budget or inventory item a task is about: first the kind,
 * then the entry (searched by name as you type).
 */
export function TaskLinkField({
	value,
	onChange,
}: {
	value: TodoLink | null
	onChange: (link: TodoLink | null) => void
}) {
	const t = useTranslations('todos')
	const [type, setType] = useState<TypeChoice>(value?.type ?? 'none')

	return (
		<div className='space-y-2'>
			<p className='text-sm leading-none font-medium'>{t('label_link')}</p>
			<SegmentedControl
				label={t('label_link')}
				value={type}
				onChange={next => {
					setType(next)
					// Another kind: the old entry no longer applies
					if (value && value.type !== next) onChange(null)
				}}
				options={[
					{ value: 'none', label: t('link_none') },
					...LINK_TYPES.map(kind => ({
						value: kind,
						label: t(`link_${kind}`),
					})),
				]}
				className='h-auto flex-wrap'
			/>
			{type !== 'none' && (
				<LinkPicker type={type} value={value} onChange={onChange} />
			)}
		</div>
	)
}

function LinkPicker({
	type,
	value,
	onChange,
}: {
	type: LinkType
	value: TodoLink | null
	onChange: (link: TodoLink | null) => void
}) {
	const t = useTranslations('todos')
	const [open, setOpen] = useState(false)
	const [query, setQuery] = useState('')
	const [options, setOptions] = useState<LinkOption[]>([])
	const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
	const latest = useRef(0)

	// Search as you type (and the first few entries when opened)
	useEffect(() => {
		if (!open) return
		const request = ++latest.current
		const timer = setTimeout(
			async () => {
				setState('loading')
				const result = await searchLinkTargets(type, query)
				// A newer search has started: drop this answer
				if (request !== latest.current) return
				setOptions(result.options)
				setState(result.error ? 'error' : 'idle')
			},
			query === '' ? 0 : 250,
		)

		return () => clearTimeout(timer)
	}, [open, type, query])

	const current = value?.type === type ? value : null

	return (
		<div className='flex items-center gap-2'>
			<Popover
				open={open}
				onOpenChange={next => {
					setOpen(next)
					if (!next) setQuery('')
				}}
			>
				<PopoverTrigger asChild>
					<Button
						type='button'
						variant='outline'
						role='combobox'
						aria-expanded={open}
						aria-label={
							current
								? `${t(`link_${type}`)}: ${current.name}`
								: t(`link_choose_${type}`)
						}
						className='min-w-0 flex-1 justify-between font-normal'
					>
						<span className='truncate'>
							{current ? current.name : t(`link_choose_${type}`)}
						</span>
						<ChevronsUpDownIcon
							className='size-4 shrink-0 opacity-50'
							aria-hidden
						/>
					</Button>
				</PopoverTrigger>
				<PopoverContent
					className='w-(--radix-popover-trigger-width) p-0'
					align='start'
				>
					<Command shouldFilter={false}>
						<CommandInput
							value={query}
							onValueChange={setQuery}
							placeholder={t('link_search')}
							aria-label={t('link_search')}
						/>
						<CommandList>
							{state === 'error' ? (
								<p role='alert' className='px-3 py-6 text-center text-sm'>
									{t('link_error')}
								</p>
							) : (
								<>
									{state === 'idle' && options.length === 0 && (
										<CommandEmpty>{t('link_empty')}</CommandEmpty>
									)}
									<CommandGroup>
										{options.map(option => (
											<CommandItem
												key={option.id}
												value={option.id}
												onSelect={() => {
													onChange({ type, id: option.id, name: option.name })
													setOpen(false)
													setQuery('')
												}}
											>
												<span className='min-w-0 flex-1'>
													<span className='block truncate'>{option.name}</span>
													{option.detail && (
														<span className='block truncate text-xs text-muted-foreground'>
															{option.detail}
														</span>
													)}
												</span>
											</CommandItem>
										))}
									</CommandGroup>
								</>
							)}
						</CommandList>
					</Command>
				</PopoverContent>
			</Popover>
			{current && (
				<Button
					type='button'
					variant='ghost'
					size='icon'
					aria-label={t('link_clear')}
					onClick={() => onChange(null)}
				>
					<XIcon aria-hidden />
				</Button>
			)}
		</div>
	)
}
