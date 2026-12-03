'use client'

import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type SegmentedOption<T extends string> = {
	value: T
	label: string
	icon?: ReactNode
	count?: number
	/** Icon-only button: the label stays available to screen readers. */
	hideLabel?: boolean
}

/**
 * Mutually exclusive toggle buttons: one `aria-pressed="true"` at a time, styled
 * from the attribute. Plain buttons, so Tab / Shift+Tab / Space / Enter work.
 */
export function SegmentedControl<T extends string>({
	label,
	value,
	onChange,
	options,
	className,
}: {
	label: string
	value: T
	onChange: (value: T) => void
	options: SegmentedOption<T>[]
	className?: string
}) {
	return (
		<div
			role='group'
			aria-label={label}
			className={cn(
				'inline-flex h-9 items-center gap-0.5 rounded-md bg-muted p-0.5',
				className,
			)}
		>
			{options.map(option => (
				<button
					key={option.value}
					type='button'
					aria-pressed={option.value === value}
					onClick={() => onChange(option.value)}
					className='inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap text-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs motion-reduce:transition-none dark:aria-pressed:bg-input/50 [&_svg]:size-4 [&_svg]:shrink-0'
				>
					{option.icon}
					<span className={option.hideLabel ? 'sr-only' : undefined}>
						{option.label}
					</span>
					{option.count != null && (
						<Badge
							variant='outline'
							className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
						>
							{option.count}
						</Badge>
					)}
				</button>
			))}
		</div>
	)
}
