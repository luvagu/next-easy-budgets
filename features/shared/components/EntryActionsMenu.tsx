'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { EllipsisIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from '@/i18n/navigation'
import { AlertDialog, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
	TABS,
} from '@/constants/types'
import { cn, isLoanPaid } from '@/lib/utils'
import { archiveBudget } from '@/features/budgets/actions/budgets'
import { archiveLoan } from '@/features/loans/actions/loans'
import { DeleteEntryAlertDialog } from './DeleteEntryAlertDialog'

/** The "..." menu of a loan / budget (card and list row share it). */
export function EntryActionsMenu({
	type,
	entryData,
	className,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
	className?: string
}) {
	const common = useTranslations('common')
	const t = useTranslations('dashboard')

	const { id, name, isArchived } = entryData

	const isLoan = type === ENTRY_TYPES.LOAN
	const item = isLoan ? ENTRY_TYPES.INSTALLMENT : ENTRY_TYPES.EXPENSE

	// Budgets can always be archived; loans only once fully paid (the server
	// enforces the same rule).
	const canArchive = !isArchived && (!isLoan || isLoanPaid(entryData))

	const [isArchivePending, startArchiveTransition] = useTransition()

	const onToggleArchive = () => {
		const nextArchived = !isArchived

		startArchiveTransition(async () => {
			const response = isLoan
				? await archiveLoan(id, nextArchived)
				: await archiveBudget(id, nextArchived)

			if (response.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response.message)
			}
		})
	}

	const addLabel = t('label_add_entry_or_item', {
		entryOrItem: common(`label_${item}`, { count: 1 }),
	})

	return (
		<AlertDialog>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant='outline'
						className={cn('size-8 shrink-0 p-0', className)}
					>
						<span className='sr-only'>{t('label_card_actions', { name })}</span>
						<EllipsisIcon className='size-4' />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem asChild>
						<Link href={`/dashboard/${type}/${id}/edit`}>
							{t('label_edit')}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link href={`/dashboard/${type}/${id}/edit?tab=${TABS.ITEMS}`}>
							{t('label_view_items', {
								items: common(`label_${item}`, { count: 0 }),
							})}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link href={`/dashboard/${type}/${id}/${item}/new`}>
							{addLabel}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					{(canArchive || isArchived) && (
						<DropdownMenuItem
							disabled={isArchivePending}
							onSelect={onToggleArchive}
						>
							{isArchived ? t('label_unarchive') : t('label_archive')}
						</DropdownMenuItem>
					)}
					<AlertDialogTrigger asChild>
						<DropdownMenuItem variant='destructive'>
							{t('label_delete')}
						</DropdownMenuItem>
					</AlertDialogTrigger>
				</DropdownMenuContent>
			</DropdownMenu>
			<DeleteEntryAlertDialog type={type} id={id} />
		</AlertDialog>
	)
}
