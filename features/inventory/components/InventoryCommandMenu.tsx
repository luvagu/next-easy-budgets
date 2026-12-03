'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import {
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
} from '@/components/ui/command'
import { useRouter } from '@/i18n/navigation'
import {
	AlertTriangleIcon,
	BanIcon,
	CalculatorIcon,
	GlobeIcon,
	DownloadIcon,
	HistoryIcon,
	LayersIcon,
	ListChecksIcon,
	PlusIcon,
	ReceiptTextIcon,
	SearchIcon,
	ShoppingCartIcon,
	TagsIcon,
	UploadIcon,
	WalletIcon,
	HandCoinsIcon,
} from 'lucide-react'

type StockTab = 'all' | 'low' | 'out' | 'sale'

/** Ctrl/Cmd + K: run an action, switch the stock tab, search or jump. */
export function InventoryCommandMenu({
	open,
	onOpenChange,
	onRegisterSale,
	onAddItem,
	onExportAll,
	onCalculator,
	onRegion,
	onBulkUpload,
	onSalesHistory,
	onTaxonomy,
	onShowTab,
	onSearch,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	onRegisterSale: () => void
	onAddItem: () => void
	onExportAll: () => void
	onCalculator?: () => void
	onRegion: () => void
	onBulkUpload: () => void
	onSalesHistory: () => void
	onTaxonomy: () => void
	onShowTab: (tab: StockTab) => void
	onSearch: (text: string) => void
}) {
	const t = useTranslations('inventory')
	const common = useTranslations('common')
	const router = useRouter()
	const [query, setQuery] = useState('')

	// Close first, then run: a dialog that opens from the command must not
	// fight the palette for focus
	const run = (action: () => void) => () => {
		onOpenChange(false)
		setQuery('')
		// After the palette's close animation hands focus back
		setTimeout(action, 0)
	}

	const text = query.trim()

	return (
		<CommandDialog
			open={open}
			onOpenChange={next => {
				onOpenChange(next)
				if (!next) setQuery('')
			}}
			title={t('cmd_title')}
			description={t('cmd_description')}
		>
			<CommandInput
				value={query}
				onValueChange={setQuery}
				placeholder={t('cmd_placeholder')}
			/>
			<CommandList>
				<CommandEmpty>{t('cmd_empty')}</CommandEmpty>

				<CommandGroup heading={t('cmd_group_actions')}>
					<CommandItem onSelect={run(onRegisterSale)}>
						<ReceiptTextIcon aria-hidden />
						{t('label_register_sale')}
					</CommandItem>
					<CommandItem onSelect={run(onAddItem)}>
						<PlusIcon aria-hidden />
						{t('label_add_item')}
					</CommandItem>
					<CommandItem onSelect={run(onExportAll)}>
						<DownloadIcon aria-hidden />
						{t('label_export_all')}
					</CommandItem>
					{onCalculator && (
						<CommandItem onSelect={run(onCalculator)}>
							<CalculatorIcon aria-hidden />
							{t('label_calculator')}
						</CommandItem>
					)}
					<CommandItem onSelect={run(onBulkUpload)}>
						<UploadIcon aria-hidden />
						{t('label_bulk_upload')}
					</CommandItem>
					<CommandItem onSelect={run(onSalesHistory)}>
						<HistoryIcon aria-hidden />
						{t('label_sales_history')}
					</CommandItem>
					<CommandItem onSelect={run(onTaxonomy)}>
						<TagsIcon aria-hidden />
						{t('label_manage_taxonomy')}{' '}
					</CommandItem>
					<CommandItem onSelect={run(onRegion)}>
						<GlobeIcon aria-hidden />
						{t('label_region')}
					</CommandItem>
				</CommandGroup>

				<CommandSeparator />
				<CommandGroup heading={t('cmd_group_show')}>
					<CommandItem onSelect={run(() => onShowTab('all'))}>
						<LayersIcon aria-hidden />
						{t('cmd_show_all')}
					</CommandItem>
					<CommandItem onSelect={run(() => onShowTab('low'))}>
						<AlertTriangleIcon aria-hidden />
						{t('cmd_show_low')}
					</CommandItem>
					<CommandItem onSelect={run(() => onShowTab('out'))}>
						<BanIcon aria-hidden />
						{t('cmd_show_out')}
					</CommandItem>
					<CommandItem onSelect={run(() => onShowTab('sale'))}>
						<ShoppingCartIcon aria-hidden />
						{t('cmd_show_sale')}
					</CommandItem>
				</CommandGroup>

				<CommandSeparator />
				<CommandGroup heading={t('cmd_group_go')}>
					<CommandItem onSelect={run(() => router.push('/dashboard/budgets'))}>
						<WalletIcon aria-hidden />
						{common('label_budget', { count: 2 })}
					</CommandItem>
					<CommandItem onSelect={run(() => router.push('/dashboard/loans'))}>
						<HandCoinsIcon aria-hidden />
						{common('label_loan', { count: 2 })}
					</CommandItem>
					<CommandItem onSelect={run(() => router.push('/dashboard/todos'))}>
						<ListChecksIcon aria-hidden />
						{common('label_todos')}
					</CommandItem>
				</CommandGroup>
				{text.length > 0 && (
					<>
						<CommandSeparator />
						<CommandGroup forceMount>
							<CommandItem
								forceMount
								value={`search-items ${text}`}
								onSelect={run(() => onSearch(text))}
							>
								<SearchIcon aria-hidden />
								{t('cmd_search_for', { query: text })}
							</CommandItem>
						</CommandGroup>
					</>
				)}
			</CommandList>
		</CommandDialog>
	)
}
