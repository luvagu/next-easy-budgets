import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Header, summary card and items table while the entry loads. */
export default function Loading() {
	return (
		<div className='space-y-6' aria-busy='true'>
			<div className='flex items-start gap-3'>
				<Skeleton className='size-9 rounded-full' />
				<div className='space-y-2'>
					<Skeleton className='h-8 w-64' />
					<Skeleton className='h-6 w-28 rounded-md' />
				</div>
			</div>
			<Card className='h-[168px] rounded-md p-5 shadow-none'>
				<Skeleton className='h-full rounded-md' />
			</Card>
			<Skeleton className='h-9 w-56 rounded-md' />
			<Skeleton className='h-60 w-full rounded-md' />
		</div>
	)
}
