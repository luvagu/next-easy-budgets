import { getTranslations } from 'next-intl/server'
import { InventoryClient } from '@/features/inventory/components/InventoryClient'
import { AttentionStrip } from '@/features/reminders/components/AttentionStrip'
import { FreshOnNavigation } from '../_components/FreshOnNavigation'

export default async function InventoryPage({
	searchParams,
}: {
	searchParams: Promise<{ sales?: string }>
}) {
	const [common, { sales }] = await Promise.all([
		getTranslations('common'),
		searchParams,
	])

	return (
		<FreshOnNavigation>
			<InventoryClient
				title={common('label_inventory')}
				notice={<AttentionStrip source='invoice' />}
				openSales={sales === 'open'}
			/>
		</FreshOnNavigation>
	)
}
