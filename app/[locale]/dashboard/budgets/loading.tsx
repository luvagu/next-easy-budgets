import { EntriesSkeleton } from '@/features/shared/components/EntriesSkeleton'
import { SectionHeaderSkeleton } from '../_components/SectionHeaderSkeleton'

export default function Loading() {
	return (
		<>
			<SectionHeaderSkeleton />
			<EntriesSkeleton />
		</>
	)
}
