import { getTranslations } from 'next-intl/server'
import { InventoryClient } from '@/features/inventory/components/InventoryClient'
import { FreshOnNavigation } from '../_components/FreshOnNavigation'
import { SectionHeader } from '../_components/SectionHeader'

export default async function InventoryPage() {
	const common = await getTranslations('common')

	return (
		<FreshOnNavigation>
			<>
				<SectionHeader title={common('label_inventory')} />
				<InventoryClient />
			</>
		</FreshOnNavigation>
	)
}
