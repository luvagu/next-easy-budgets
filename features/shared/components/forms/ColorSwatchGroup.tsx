'use client'

import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import { CheckIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { CardBgColors } from '@/constants/types'
import { CARD_ACCENT_COLORS } from '@/lib/entryStatus'
import { cn, getCardBgColorNames } from '@/lib/utils'

const COLORS = getCardBgColorNames()

/** Accent color picker: named swatches with a check on the selected one. */
export function ColorSwatchGroup({
	value,
	onChange,
	onBlur,
	id,
	'aria-describedby': describedBy,
	'aria-invalid': invalid,
}: {
	value: CardBgColors
	onChange: (value: CardBgColors) => void
	onBlur?: () => void
	id?: string
	'aria-describedby'?: string
	'aria-invalid'?: boolean | 'true' | 'false'
}) {
	const t = useTranslations('forms')

	return (
		<RadioGroupPrimitive.Root
			id={id}
			value={value}
			onValueChange={next => onChange(next as CardBgColors)}
			onBlur={onBlur}
			aria-label={t('label_card_bg_color')}
			aria-describedby={describedBy}
			aria-invalid={invalid}
			className='flex flex-wrap gap-3'
		>
			{COLORS.map(color => (
				<RadioGroupPrimitive.Item
					key={color}
					value={color}
					aria-label={t(`color_${color}`)}
					className={cn(
						'flex size-8 items-center justify-center rounded-full outline-none transition-shadow motion-reduce:transition-none',
						'ring-offset-2 ring-offset-background focus-visible:ring-[3px] focus-visible:ring-ring/60 data-[state=checked]:ring-2 data-[state=checked]:ring-foreground',
						CARD_ACCENT_COLORS[color].dot,
					)}
				>
					<RadioGroupPrimitive.Indicator>
						<CheckIcon className='size-4 text-black/70' aria-hidden />
					</RadioGroupPrimitive.Indicator>
				</RadioGroupPrimitive.Item>
			))}
		</RadioGroupPrimitive.Root>
	)
}
