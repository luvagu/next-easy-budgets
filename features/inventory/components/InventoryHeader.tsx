'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
	CalculatorIcon,
	GlobeIcon,
	CommandIcon,
	DownloadIcon,
	HistoryIcon,
	MoreHorizontalIcon,
	PlusIcon,
	ReceiptTextIcon,
	TagsIcon,
	UploadIcon,
} from 'lucide-react'

/** Title plus the two primary actions; the rest lives in the More menu. */
export function InventoryHeader({
	title,
	cartCount,
	onRegisterSale,
	onAddItem,
	onCalculator,
	onRegion,
	onBulkUpload,
	onSalesHistory,
	onTaxonomy,
	onExportAll,
	isExporting,
	onCommandMenu,
}: {
	title: string
	cartCount: number
	onRegisterSale: () => void
	onAddItem: () => void
	/** Only where the calculator applies (see the region setting). */
	onCalculator?: () => void
	onRegion: () => void
	onBulkUpload: () => void
	onSalesHistory: () => void
	onTaxonomy: () => void
	onExportAll: () => void
	isExporting: boolean
	onCommandMenu: () => void
}) {
	const t = useTranslations('inventory')

	return (
		<div className='flex flex-wrap items-center justify-between gap-3'>
			<h1 className='text-2xl font-semibold sm:text-3xl'>{title}</h1>
			<div className='flex items-center gap-2'>
				<Button
					size='sm'
					variant={cartCount > 0 ? 'default' : 'outline'}
					onClick={onRegisterSale}
				>
					<ReceiptTextIcon className='size-3.5' aria-hidden />
					{t('label_register_sale')}
					{cartCount > 0 && (
						<Badge
							variant='secondary'
							className='h-5 min-w-5 rounded-full px-1 tabular-nums'
						>
							{cartCount}
						</Badge>
					)}
				</Button>
				<Button
					size='sm'
					variant={cartCount > 0 ? 'outline' : 'default'}
					onClick={onAddItem}
				>
					<PlusIcon className='size-3.5' aria-hidden />
					{t('label_add_item')}
				</Button>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							size='icon-sm'
							variant='outline'
							aria-label={t('label_more')}
						>
							<MoreHorizontalIcon className='size-4' aria-hidden />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end'>
						<DropdownMenuItem onSelect={onCommandMenu}>
							<CommandIcon className='size-3.5' aria-hidden />
							{t('label_command_menu')}
							<DropdownMenuShortcut>⌘/Ctrl K</DropdownMenuShortcut>
						</DropdownMenuItem>
						{onCalculator && (
							<DropdownMenuItem onSelect={onCalculator}>
								<CalculatorIcon className='size-3.5' aria-hidden />
								{t('label_calculator')}
							</DropdownMenuItem>
						)}
						<DropdownMenuItem onSelect={onBulkUpload}>
							<UploadIcon className='size-3.5' aria-hidden />
							{t('label_bulk_upload')}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onExportAll} disabled={isExporting}>
							<DownloadIcon className='size-3.5' aria-hidden />
							{t('label_export_all')}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onSalesHistory}>
							<HistoryIcon className='size-3.5' aria-hidden />
							{t('label_sales_history')}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onTaxonomy}>
							<TagsIcon className='size-3.5' aria-hidden />
							{t('label_manage_taxonomy')}{' '}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onRegion}>
							<GlobeIcon className='size-3.5' aria-hidden />
							{t('label_region')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
		</div>
	)
}
