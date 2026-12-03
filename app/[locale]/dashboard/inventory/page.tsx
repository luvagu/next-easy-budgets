import { getTranslations } from 'next-intl/server'
import { InventoryClient } from '@/features/inventory/components/InventoryClient'
import { SectionHeader } from '../_components/SectionHeader'

export default async function InventoryPage() {
	const common = await getTranslations('common')

	return (
		<>
			<SectionHeader title={common('label_inventory')} />
			<InventoryClient />
		</>
	)
}
