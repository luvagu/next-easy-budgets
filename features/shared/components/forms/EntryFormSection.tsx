import type { ReactNode } from 'react'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'

/** One titled block of a create / edit form. */
export function EntryFormSection({
	title,
	description,
	children,
}: {
	title: string
	description?: string
	children: ReactNode
}) {
	return (
		<Card className='rounded-md shadow-none'>
			<CardHeader>
				<CardTitle className='text-lg'>{title}</CardTitle>
				{description && <CardDescription>{description}</CardDescription>}
			</CardHeader>
			<CardContent className='grid gap-5'>{children}</CardContent>
		</Card>
	)
}
