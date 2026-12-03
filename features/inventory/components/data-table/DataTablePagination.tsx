'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import type { ReactTable, RowData } from '@tanstack/react-table'
import type { InventoryTableFeatures } from './tableFeatures'
import { Button } from '@/components/ui/button'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	ChevronsLeftIcon,
	ChevronsRightIcon,
} from 'lucide-react'

const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50]

interface DataTablePaginationProps<TData extends RowData> {
	table: ReactTable<InventoryTableFeatures, TData>
	totalCount: number
}

export function DataTablePagination<TData extends RowData>({
	table,
	totalCount,
}: DataTablePaginationProps<TData>) {
	const t = useTranslations('inventory')
	const rowsLabelId = useId()
	const pageCount = table.getPageCount() || 1
	const pageIndex = table.state.pagination.pageIndex

	return (
		<nav
			aria-label={t('label_pagination')}
			className='flex flex-col gap-3 py-2 sm:flex-row sm:items-center sm:justify-between'
		>
			<p role='status' className='text-xs text-muted-foreground tabular-nums'>
				{t('label_total_items', { count: String(totalCount) })}
			</p>

			<div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
				{/* Rows per page */}
				<div className='flex items-center gap-2'>
					<span
						id={rowsLabelId}
						className='text-xs whitespace-nowrap text-muted-foreground'
					>
						{t('label_rows_per_page')}
					</span>
					<Select
						value={String(table.state.pagination.pageSize)}
						onValueChange={value => table.setPageSize(Number(value))}
					>
						<SelectTrigger
							size='sm'
							className='w-20 bg-background'
							aria-labelledby={rowsLabelId}
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{PAGE_SIZE_OPTIONS.map(size => (
								<SelectItem key={size} value={String(size)}>
									{size}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				{/* Page info */}
				<span className='text-xs whitespace-nowrap text-muted-foreground tabular-nums'>
					{t('label_page_of', {
						page: String(pageIndex + 1),
						total: String(pageCount),
					})}
				</span>

				{/* Navigation */}
				<div className='flex items-center gap-1'>
					<Button
						variant='outline'
						size='icon-sm'
						aria-label={t('label_first_page')}
						onClick={() => table.setPageIndex(0)}
						disabled={!table.getCanPreviousPage()}
					>
						<ChevronsLeftIcon className='size-3.5' aria-hidden />
					</Button>
					<Button
						variant='outline'
						size='icon-sm'
						aria-label={t('label_prev_page')}
						onClick={() => table.previousPage()}
						disabled={!table.getCanPreviousPage()}
					>
						<ChevronLeftIcon className='size-3.5' aria-hidden />
					</Button>
					<Button
						variant='outline'
						size='icon-sm'
						aria-label={t('label_next_page')}
						onClick={() => table.nextPage()}
						disabled={!table.getCanNextPage()}
					>
						<ChevronRightIcon className='size-3.5' aria-hidden />
					</Button>
					<Button
						variant='outline'
						size='icon-sm'
						aria-label={t('label_last_page')}
						onClick={() => table.setPageIndex(table.getPageCount() - 1)}
						disabled={!table.getCanNextPage()}
					>
						<ChevronsRightIcon className='size-3.5' aria-hidden />
					</Button>
				</div>
			</div>
		</nav>
	)
}
