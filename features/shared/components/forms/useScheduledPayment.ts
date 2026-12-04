'use client'

import { useEffect, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { todayDateString } from '@/lib/dates'
import {
	createInstallment,
	setInstallmentPaid,
} from '@/features/loans/actions/loans'
import type { LoanLike } from '@/lib/entryStatus'

export type PayMode = 'scheduled' | 'extra'

type ItemValues = { name: string; amount: number }

/**
 * A loan with an amortization table pays its next scheduled installment (the
 * row is marked paid) or adds an extra payment outside the schedule. Loans
 * without a table only add payments.
 */
export function useScheduledPayment({
	loan,
	form,
}: {
	loan?: LoanLike
	form: UseFormReturn<ItemValues>
}) {
	const t = useTranslations('forms')
	const next = loan?.scheduled?.next ?? null
	const [choice, setChoice] = useState<PayMode>('scheduled')
	// The day the scheduled row was paid: today unless it was paid earlier or later
	const [paidOn, setPaidOn] = useState(todayDateString)
	const paidOnError =
		paidOn === ''
			? t('required')
			: paidOn > todayDateString()
				? t('error_paid_on_future')
				: null
	const payMode: PayMode = next ? choice : 'extra'
	const nextId = next?.id
	const nextAmount = next?.amount

	// The form starts with what the scheduled row says
	useEffect(() => {
		if (payMode === 'scheduled' && nextAmount != null) {
			form.setValue('amount', nextAmount)
		}
	}, [payMode, nextId, nextAmount, form])

	const changePayMode = (mode: PayMode) => {
		setChoice(mode)
		form.setValue('amount', mode === 'scheduled' && next ? next.amount : 0, {
			shouldDirty: true,
			shouldValidate: form.formState.isSubmitted,
		})
	}

	/** Clears the form, keeping the scheduled row's amount when that is what is paid. */
	const resetForm = () => {
		setPaidOn(todayDateString())
		form.reset({
			name: '',
			amount: payMode === 'scheduled' && nextAmount != null ? nextAmount : 0,
		})
	}

	const save = async (values: ItemValues, parentId: string) => {
		if (payMode === 'scheduled' && next) {
			if (paidOnError) return { error: true, message: paidOnError }

			return setInstallmentPaid({
				id: next.id,
				parentId,
				isPaid: true,
				paidOn,
				amount: values.amount,
				name: values.name,
			})
		}

		return createInstallment(values, parentId)
	}

	return {
		payMode,
		changePayMode,
		next,
		save,
		resetForm,
		paidOn: { value: paidOn, onChange: setPaidOn, error: paidOnError },
	}
}
