'use client'

import { useState } from 'react'
import { XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { MAX_PASTED_TASKS, type PastedTasks } from '../lib/paste'

/**
 * Pasting a list into the composer offers to add one task per line. The user
 * can drop lines from the list before adding.
 */
export function PasteTasksDialog({
	pasted,
	onCancel,
	onConfirm,
}: {
	/** `null` keeps the dialog closed. */
	pasted: PastedTasks | null
	onCancel: () => void
	onConfirm: (names: string[]) => void
}) {
	return (
		<Dialog open={pasted != null} onOpenChange={open => !open && onCancel()}>
			<DialogContent className='sm:max-w-lg'>
				{/* Keyed by paste: the removed lines start fresh each time */}
				{pasted && (
					<PasteForm
						key={pasted.names.join('\n')}
						pasted={pasted}
						onCancel={onCancel}
						onConfirm={onConfirm}
					/>
				)}
			</DialogContent>
		</Dialog>
	)
}

function PasteForm({
	pasted,
	onCancel,
	onConfirm,
}: {
	pasted: PastedTasks
	onCancel: () => void
	onConfirm: (names: string[]) => void
}) {
	const t = useTranslations('todos')
	const [names, setNames] = useState(pasted.names)

	return (
		<>
			<DialogHeader>
				<DialogTitle>{t('paste_title', { count: names.length })}</DialogTitle>
				<DialogDescription>{t('paste_desc')}</DialogDescription>
			</DialogHeader>
			{names.length > 0 && (
				<ul className='max-h-64 divide-y overflow-y-auto rounded-md border'>
					{names.map((name, index) => (
						<li
							// Names can repeat: the position is part of the key
							key={`${index}-${name}`}
							className='flex items-center gap-2 py-1 pr-1 pl-3 text-sm'
						>
							<span className='min-w-0 flex-1 break-words'>{name}</span>
							<Button
								type='button'
								variant='ghost'
								size='icon-sm'
								className='size-9 shrink-0'
								aria-label={t('paste_remove', { name })}
								onClick={() =>
									setNames(current => current.filter((_, i) => i !== index))
								}
							>
								<XIcon className='size-4' aria-hidden />
							</Button>
						</li>
					))}
				</ul>
			)}
			{(pasted.skipped > 0 || pasted.truncated) && (
				<p className='text-sm text-muted-foreground'>
					{pasted.skipped > 0 && t('paste_skipped', { count: pasted.skipped })}{' '}
					{pasted.truncated && t('paste_truncated', { max: MAX_PASTED_TASKS })}
				</p>
			)}
			<DialogFooter>
				<Button type='button' variant='ghost' onClick={onCancel}>
					{t('label_cancel')}
				</Button>
				<Button
					type='button'
					disabled={names.length === 0}
					onClick={() => onConfirm(names)}
				>
					{t('paste_confirm', { count: names.length })}
				</Button>
			</DialogFooter>
		</>
	)
}
