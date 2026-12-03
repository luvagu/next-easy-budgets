'use client'

import {
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { DeleteEntry, ENTRY_TYPES } from '@/constants/types'
import { useTransition } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { deleteBudget, deleteExpense } from '@/features/budgets/actions/budgets'
import { deleteLoan, deleteInstallment } from '@/features/loans/actions/loans'

export function DeleteEntryAlertDialog({
	type,
	id,
	name,
	itemCount,
	parentId,
	onDeleted,
}: {
	type: DeleteEntry
	id: string
	/** Name of the loan / budget, shown in the question. */
	name: string
	/** Installments / expenses that go with it, when known. */
	itemCount?: number
	parentId?: string
	/** Called after a successful delete (e.g. to leave the page of the deleted entry). */
	onDeleted?: () => void
}) {
	const t = useTranslations('alert_dialogs')
	const [isDeletePending, startDeleteTransition] = useTransition()

	const isExpenseOrInstallment =
		type === ENTRY_TYPES.EXPENSE || type === ENTRY_TYPES.INSTALLMENT

	const entryKey = type === ENTRY_TYPES.BUDGET ? 'budget' : 'loan'

	const titleText = isExpenseOrInstallment
		? t('alert_delete_title')
		: t(`alert_delete_${entryKey}_title`, { name })
	const descriptionText = isExpenseOrInstallment
		? t('alert_delete_description_item', {
				type: t(`label_${type}`, { count: 1 }),
			})
		: itemCount != null && itemCount > 0
			? t(`alert_delete_${entryKey}_description_count`, {
					name,
					count: itemCount,
				})
			: t(`alert_delete_${entryKey}_description`, { name })

	const onDelete = () => {
		startDeleteTransition(async () => {
			let action

			switch (type) {
				case ENTRY_TYPES.BUDGET:
					action = deleteBudget.bind(null, id)
					break
				case ENTRY_TYPES.LOAN:
					action = deleteLoan.bind(null, id)
					break
				case ENTRY_TYPES.EXPENSE:
					action = deleteExpense.bind(null, { id, parentId })
					break
				case ENTRY_TYPES.INSTALLMENT:
					action = deleteInstallment.bind(null, { id, parentId })
					break
				default:
					break
			}

			const response = action && (await action())

			if (response && !response.error) {
				toast.success(response.message)
				onDeleted?.()
			}

			if (response && response.error) {
				toast.error(response.message)
			}
		})
	}

	return (
		<AlertDialogContent>
			<AlertDialogHeader>
				<AlertDialogTitle className='break-words'>{titleText}</AlertDialogTitle>
				<AlertDialogDescription className='break-words'>
					{descriptionText}
				</AlertDialogDescription>
			</AlertDialogHeader>
			<AlertDialogFooter>
				<AlertDialogCancel>{t('alert_delete_cancel')}</AlertDialogCancel>
				<AlertDialogAction
					onClick={onDelete}
					disabled={isDeletePending}
					className='bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60'
				>
					{t('alert_delete_delete')}
				</AlertDialogAction>
			</AlertDialogFooter>
		</AlertDialogContent>
	)
}
