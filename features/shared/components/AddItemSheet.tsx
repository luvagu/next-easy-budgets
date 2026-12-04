'use client'

import {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { ENTRY_TYPES, FormItemType } from '@/constants/types'
import { createExpense } from '@/features/budgets/actions/budgets'
import { getEntryItemSchema } from '@/features/shared/schemas/entries'
import type { LoanLike } from '@/lib/entryStatus'
import { EntryItemFields } from './forms/EntryItemFields'
import { useScheduledPayment } from './forms/useScheduledPayment'

type ItemFormValues = z.infer<ReturnType<typeof getEntryItemSchema>>

const AddItemContext = createContext<{ openAddItem: () => void } | null>(null)

/** Opens the add-item sheet; `null` outside an `AddItemSheetProvider`. */
export function useAddItem() {
	return useContext(AddItemContext)
}

/**
 * Shares one "add installment / expense" sheet between the page header, the
 * empty state and the items table.
 */
export function AddItemSheetProvider({
	entryItem,
	parentId,
	remaining,
	loan,
	children,
}: {
	entryItem: FormItemType
	parentId: string
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining: number
	loan?: LoanLike
	children: ReactNode
}) {
	const t = useTranslations('forms')
	const common = useTranslations('common')
	const [open, setOpen] = useState(false)

	const isExpense = entryItem === ENTRY_TYPES.EXPENSE
	const entry = isExpense ? ENTRY_TYPES.BUDGET : ENTRY_TYPES.LOAN

	const form = useForm<ItemFormValues>({
		resolver: zodResolver(
			getEntryItemSchema(t('required'), {
				nameOptional: entryItem === ENTRY_TYPES.INSTALLMENT,
			}),
		),
		mode: 'onTouched',
		defaultValues: { name: '', amount: 0 },
	})

	const { payMode, changePayMode, next, save, resetForm, paidOn } =
		useScheduledPayment({ loan, form })

	// The button that opened the sheet. It can be gone by the time the sheet
	// closes (the empty-state button disappears once an item exists, a refresh
	// can remount the header), so focus falls back to the header's button.
	const openerRef = useRef<HTMLElement | null>(null)

	const openAddItem = useCallback(() => {
		openerRef.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null
		setOpen(true)
	}, [])
	const value = useMemo(() => ({ openAddItem }), [openAddItem])

	const submit = (keepOpen: boolean) =>
		form.handleSubmit(async values => {
			const action = isExpense ? createExpense : save
			const response = await action(values, parentId)

			if (response.error) {
				toast.error(response.message)
				return
			}

			toast.success(response.message)
			resetForm()

			if (keepOpen) {
				// After the buttons are re-enabled, or focus falls back to the dialog.
				setTimeout(() => form.setFocus('name'), 0)
			} else {
				setOpen(false)
			}
		})

	const onOpenChange = (next: boolean) => {
		setOpen(next)
		if (!next) resetForm()
	}

	const isPending = form.formState.isSubmitting

	return (
		<AddItemContext.Provider value={value}>
			{children}
			<Sheet open={open} onOpenChange={onOpenChange}>
				<SheetContent
					className='w-full gap-0 sm:max-w-md'
					onCloseAutoFocus={event => {
						event.preventDefault()
						const opener = openerRef.current
						const target = opener?.isConnected
							? opener
							: document.querySelector<HTMLElement>('[data-add-item-trigger]')
						target?.focus()
					}}
				>
					<SheetHeader>
						<SheetTitle>{t(`label_add_${entry}_item`)}</SheetTitle>
						<SheetDescription>
							{t('description_add_item_sheet')}
						</SheetDescription>
					</SheetHeader>
					<Form {...form}>
						<form
							onSubmit={submit(false)}
							className='flex flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4'
							noValidate
						>
							<EntryItemFields
								form={form}
								entryItem={entryItem}
								remaining={remaining}
								loan={loan}
								payMode={payMode}
								onPayModeChange={changePayMode}
								paidOn={paidOn}
							/>
							<SheetFooter className='mt-auto flex-col gap-2 p-0 sm:flex-row sm:justify-end'>
								<Button
									type='button'
									variant='ghost'
									onClick={() => onOpenChange(false)}
								>
									{common('label_cancel')}
								</Button>
								<Button
									type='button'
									variant='outline'
									disabled={isPending}
									onClick={submit(true)}
								>
									{t('label_add_another')}
								</Button>
								<Button type='submit' disabled={isPending}>
									{isPending && <Spinner aria-hidden />}
									{next != null && payMode === 'scheduled'
										? t('label_mark_paid')
										: t(`label_create_${entryItem}`)}
								</Button>
							</SheetFooter>
						</form>
					</Form>
				</SheetContent>
			</Sheet>
		</AddItemContext.Provider>
	)
}
