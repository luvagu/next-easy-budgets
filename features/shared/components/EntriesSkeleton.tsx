import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Loading placeholder shaped like the KPI row, toolbar and a few cards. */
export function EntriesSkeleton() {
	return (
		<div className='flex flex-col gap-4' aria-busy='true'>
			<div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
				{Array.from({ length: 4 }, (_, index) => (
					<Skeleton key={index} className='h-[106px] rounded-md' />
				))}
			</div>
			<Skeleton className='h-9 w-72 rounded-md' />
			<Skeleton className='h-9 w-full max-w-xl rounded-md' />
			<div className='grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
				{Array.from({ length: 3 }, (_, index) => (
					<Card key={index} className='h-[252px] rounded-md shadow-none'>
						<Skeleton className='m-5 h-full rounded-md' />
					</Card>
				))}
			</div>
		</div>
	)
}
