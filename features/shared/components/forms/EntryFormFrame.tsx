'use client'

import type { FormEventHandler, ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { CircleAlertIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { UnsavedChangesGuard } from '../UnsavedChangesGuard'

/**
 * Shared layout of the loan / budget forms: sections on the left, an optional
 * preview column on the right and a sticky action bar. Without `aside` (edit)
 * it is a single column.
 */
export function EntryFormFrame({
	onSubmit,
	children,
	aside,
	submitLabel,
	cancelHref,
	isPending,
	showErrorSummary,
	editState,
}: {
	onSubmit: FormEventHandler<HTMLFormElement>
	children: ReactNode
	aside?: ReactNode
	submitLabel: string
	/** Shows a Cancel button (create flow). */
	cancelHref?: string
	isPending: boolean
	showErrorSummary: boolean
	/** Edit flow: unsaved-changes bar and navigation guard. */
	editState?: { isDirty: boolean; onDiscard: () => void }
}) {
	const t = useTranslations('forms')
	const common = useTranslations('common')

	return (
		<form
			onSubmit={onSubmit}
			noValidate
			className={cn(
				'grid grid-cols-1 gap-6',
				aside && 'lg:grid-cols-[minmax(0,1fr)_22rem]',
			)}
		>
			<div className='grid gap-6'>
				{showErrorSummary && (
					<Alert variant='destructive' role='alert'>
						<CircleAlertIcon aria-hidden />
						<AlertDescription>{t('error_form_summary')}</AlertDescription>
					</Alert>
				)}
				{children}
			</div>

			{aside && (
				<aside className='grid content-start gap-4 lg:sticky lg:top-20 lg:self-start'>
					{aside}
				</aside>
			)}

			<div
				className={cn(
					'flex items-center justify-end gap-2',
					(cancelHref || editState) &&
						'sticky bottom-0 z-10 rounded-md border bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80',
					aside && 'lg:col-span-2',
				)}
			>
				{editState && (
					<>
						<UnsavedChangesGuard when={editState.isDirty && !isPending} />
						<p role='status' className='mr-auto text-sm text-muted-foreground'>
							{editState.isDirty ? t('label_unsaved_changes') : ''}
						</p>
						<Button
							type='button'
							variant='ghost'
							disabled={!editState.isDirty || isPending}
							onClick={editState.onDiscard}
						>
							{t('label_discard')}
						</Button>
					</>
				)}
				{cancelHref && (
					<Button asChild variant='ghost'>
						<Link href={cancelHref}>{common('label_cancel')}</Link>
					</Button>
				)}
				<Button
					type='submit'
					disabled={isPending || (editState != null && !editState.isDirty)}
				>
					{isPending && <Spinner aria-hidden />}
					{submitLabel}
				</Button>
			</div>
		</form>
	)
}
