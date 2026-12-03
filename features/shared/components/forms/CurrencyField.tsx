'use client'

import { NumericInput } from '@/components/ui/numeric-input'

/** Amount input with a currency prefix; `0` shows as empty. */
export function CurrencyField({
	value,
	onChange,
	onBlur,
	id,
	'aria-label': ariaLabel,
	'aria-describedby': describedBy,
	'aria-invalid': invalid,
}: {
	value: number
	onChange: (value: number) => void
	onBlur?: () => void
	id?: string
	'aria-label'?: string
	'aria-describedby'?: string
	'aria-invalid'?: boolean | 'true' | 'false'
}) {
	return (
		<div className='relative'>
			<span
				aria-hidden
				className='pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground'
			>
				$
			</span>
			<NumericInput
				id={id}
				value={value}
				onChange={onChange}
				onBlur={onBlur}
				placeholder='0.00'
				aria-label={ariaLabel}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				className='pl-7'
			/>
		</div>
	)
}
