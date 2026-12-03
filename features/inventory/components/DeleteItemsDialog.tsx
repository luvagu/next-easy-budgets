'use client'

import { useTranslations } from 'next-intl'
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/** Confirms deleting one or several items (names listed, at most five). */
export function DeleteItemsDialog({
	names,
	count,
	isPending,
	onConfirm,
	onCancel,
}: {
	/** `null` keeps the dialog closed. */
	names: string[] | null
	count: number
	isPending: boolean
	onConfirm: () => void
	onCancel: () => void
}) {
	const t = useTranslations('inventory')

	return (
		<AlertDialog
			open={names != null}
			onOpenChange={open => {
				if (!open && !isPending) onCancel()
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t('dialog_delete_title', { count })}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t('dialog_delete_desc')}
					</AlertDialogDescription>
				</AlertDialogHeader>
				{names != null && names.length > 0 && (
					<ul className='list-disc space-y-0.5 pl-5 text-sm'>
						{names.slice(0, 5).map(name => (
							<li key={name} className='truncate'>
								{name}
							</li>
						))}
						{names.length > 5 && <li className='list-none'>…</li>}
					</ul>
				)}
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>
						{t('label_cancel')}
					</AlertDialogCancel>
					{/* A plain Button: the dialog stays open while the delete runs */}
					<Button
						variant='destructive'
						onClick={onConfirm}
						disabled={isPending}
					>
						{isPending && <Spinner className='size-4' />}
						{t('label_delete')}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
