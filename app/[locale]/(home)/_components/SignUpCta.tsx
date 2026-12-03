'use client'

import { ArrowRightIcon } from 'lucide-react'
import { SignUpButton } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Sign-up button. Render it only for signed-out visitors (see PrimaryCta): it must not wait for Clerk to load, or it would pop in and shift the layout. */
export function SignUpCta({
	children,
	size = 'lg',
	variant = 'default',
	className,
	showArrow = true,
}: {
	children: React.ReactNode
	size?: React.ComponentProps<typeof Button>['size']
	variant?: React.ComponentProps<typeof Button>['variant']
	className?: string
	showArrow?: boolean
}) {
	return (
		<SignUpButton>
			<Button
				size={size}
				variant={variant}
				className={cn('group cursor-pointer', className)}
			>
				{children}
				{showArrow && (
					<ArrowRightIcon
						aria-hidden
						className='transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0'
					/>
				)}
			</Button>
		</SignUpButton>
	)
}
