import { Skeleton } from '@/components/ui/skeleton'
import { SectionHeaderSkeleton } from '../_components/SectionHeaderSkeleton'

export default function Loading() {
	return (
		<>
			<SectionHeaderSkeleton />
			<Skeleton className='h-96 w-full rounded-md' aria-hidden />
		</>
	)
}
