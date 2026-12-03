import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type Kpi = {
	key: string
	label: string
	value: string
	hint?: string
	/** Colors the value (e.g. overdue = danger). Never the only signal: hint text explains it. */
	tone?: 'default' | 'success' | 'warning' | 'danger'
}

const TONE_CLASSES: Record<NonNullable<Kpi['tone']>, string> = {
	default: '',
	success: 'text-green-700 dark:text-green-400',
	warning: 'text-amber-700 dark:text-amber-400',
	danger: 'text-red-700 dark:text-red-400',
}

export function EntriesKpiRow({ items }: { items: Kpi[] }) {
	return (
		<dl className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
			{items.map(item => (
				<Card key={item.key} className='gap-1 rounded-md px-4 py-4 shadow-none'>
					<dt className='text-sm text-muted-foreground'>{item.label}</dt>
					<dd
						className={cn(
							'text-xl font-semibold tabular-nums sm:text-2xl',
							TONE_CLASSES[item.tone ?? 'default'],
						)}
					>
						{item.value}
					</dd>
					{item.hint && (
						<dd className='text-xs text-muted-foreground'>{item.hint}</dd>
					)}
				</Card>
			))}
		</dl>
	)
}
