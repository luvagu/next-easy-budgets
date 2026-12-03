'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	ChevronLeftIcon,
	EllipsisIcon,
	PlusIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Link, useRouter } from '@/i18n/navigation'
import { AlertDialog, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
} from '@/constants/types'
import { CARD_ACCENT_COLORS, getEntryStatus } from '@/lib/entryStatus'
import { cn, isLoanPaid } from '@/lib/utils'
import { archiveLoan } from '@/features/loans/actions/loans'
import { useAddItem } from './AddItemSheet'
import { DeleteEntryAlertDialog } from './DeleteEntryAlertDialog'
import { EntryStatusBadge } from './EntryStatusBadge'

export function EntryDetailHeader({
	type,
	entryData,
	itemCount,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
	/** Installments / expenses of the entry, for the delete question. */
	itemCount?: number
}) {
	const t = useTranslations('dashboard')
	const forms = useTranslations('forms')
	const common = useTranslations('common')
	const router = useRouter()
	const addItem = useAddItem()

	const { id, name, bgColor, isArchived } = entryData

	const isLoan = type === ENTRY_TYPES.LOAN
	const item = isLoan ? ENTRY_TYPES.INSTALLMENT : ENTRY_TYPES.EXPENSE
	const listHref = isLoan ? '/dashboard/loans' : '/dashboard/budgets'
	const accent = CARD_ACCENT_COLORS[bgColor] ?? CARD_ACCENT_COLORS.white

	// Same rule as the cards: only loans can be archived, once paid.
	const canArchive = isLoan && !isArchived && isLoanPaid(entryData)
	const canQuickAdd = !isArchived && !(isLoan && isLoanPaid(entryData))

	const [isArchivePending, startArchiveTransition] = useTransition()

	const onToggleArchive = () => {
		const nextArchived = !isArchived

		startArchiveTransition(async () => {
			const response = await archiveLoan(id, nextArchived)

			if (response.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response.message)
			}
		})
	}

	return (
		<header className='flex flex-wrap items-start justify-between gap-x-4 gap-y-3'>
			<div className='flex min-w-0 items-start gap-3'>
				<Button
					asChild
					size='icon'
					variant='outline'
					className='mt-0.5 size-9 shrink-0 rounded-full'
				>
					<Link
						href={listHref}
						aria-label={t('label_back_to_list', {
							entries: common(`label_${type}`, { count: 2 }).toLowerCase(),
						})}
					>
						<ChevronLeftIcon aria-hidden />
					</Link>
				</Button>
				<div className='min-w-0 space-y-2'>
					<h1 className='flex min-w-0 items-center gap-2.5 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl'>
						<span
							aria-hidden
							className={cn('size-3 shrink-0 rounded-full', accent.dot)}
						/>
						<span className='min-w-0 truncate'>{name}</span>
					</h1>
					<div className='flex flex-wrap items-center gap-1.5'>
						<EntryStatusBadge status={getEntryStatus(type, entryData)} />
						{isLoan && (
							<Badge variant='outline' className='px-2 py-0.5 text-xs'>
								{forms(
									entryData.isAgainst ? 'label_loan_against' : 'label_loan_for',
								)}
							</Badge>
						)}
						{isArchived && (
							<Badge variant='secondary' className='gap-1 px-2 py-0.5 text-xs'>
								<ArchiveIcon aria-hidden />
								{t('label_archived')}
							</Badge>
						)}
					</div>
				</div>
			</div>

			<div className='flex items-center gap-2'>
				{canQuickAdd &&
					(addItem ? (
						<Button
							size='sm'
							data-add-item-trigger
							onClick={addItem.openAddItem}
						>
							<PlusIcon aria-hidden />
							{forms(`label_add_${type}_item`)}
						</Button>
					) : (
						<Button asChild size='sm'>
							<Link href={`/dashboard/${type}/${id}/${item}/new`}>
								<PlusIcon aria-hidden />
								{forms(`label_add_${type}_item`)}
							</Link>
						</Button>
					))}
				{isLoan && (canArchive || isArchived) && (
					<Button
						variant='outline'
						size='sm'
						disabled={isArchivePending}
						onClick={onToggleArchive}
					>
						{isArchived ? (
							<ArchiveRestoreIcon aria-hidden />
						) : (
							<ArchiveIcon aria-hidden />
						)}
						{isArchived ? t('label_unarchive') : t('label_archive')}
					</Button>
				)}
				<AlertDialog>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant='outline' size='icon' className='size-8'>
								<span className='sr-only'>
									{t('label_card_actions', { name })}
								</span>
								<EllipsisIcon aria-hidden />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align='end'>
							<AlertDialogTrigger asChild>
								<DropdownMenuItem variant='destructive'>
									{t('label_delete')}
								</DropdownMenuItem>
							</AlertDialogTrigger>
						</DropdownMenuContent>
					</DropdownMenu>
					<DeleteEntryAlertDialog
						type={type}
						id={id}
						name={name}
						itemCount={itemCount}
						onDeleted={() => router.push(listHref)}
					/>
				</AlertDialog>
			</div>
		</header>
	)
}
