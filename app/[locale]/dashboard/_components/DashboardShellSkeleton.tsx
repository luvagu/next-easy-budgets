import { Skeleton } from '@/components/ui/skeleton'

/** Static stand-in for the dashboard chrome while the real one streams in. */
export function DashboardShellSkeleton() {
	return (
		<div className='flex min-h-svh' aria-hidden>
			<div className='hidden w-64 shrink-0 flex-col gap-3 border-r p-4 md:flex'>
				<Skeleton className='h-8 w-40' />
				<div className='mt-6 flex flex-col gap-2'>
					<Skeleton className='h-9 w-full' />
					<Skeleton className='h-9 w-full' />
					<Skeleton className='h-9 w-full' />
					<Skeleton className='h-9 w-full' />
				</div>
			</div>
			<div className='flex min-w-0 flex-1 flex-col'>
				<div className='flex h-14 items-center border-b px-4'>
					<Skeleton className='size-7' />
				</div>
				<div className='mx-auto w-full max-w-7xl p-4 sm:p-6'>
					<Skeleton className='h-9 w-48' />
				</div>
			</div>
		</div>
	)
}
