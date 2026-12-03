import { Skeleton } from '@/components/ui/skeleton'

/** Placeholder for SectionHeader (title + add button). */
export function SectionHeaderSkeleton() {
	return (
		<div className='flex items-center justify-between gap-4' aria-hidden>
			<Skeleton className='h-9 w-48' />
			<Skeleton className='h-9 w-36 rounded-md' />
		</div>
	)
}
