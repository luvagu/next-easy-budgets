import { daysUntilDateString } from '@/lib/dates'

export type DueStatus = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'none'

/** Where a due date stands today. Finished tasks are never overdue. */
export function getDueStatus(
	dueDate: string | null,
	completed: boolean,
): DueStatus {
	if (dueDate == null) return 'none'
	const days = daysUntilDateString(dueDate)

	if (days < 0) return completed ? 'upcoming' : 'overdue'
	if (days === 0) return 'today'
	if (days === 1) return 'tomorrow'

	return 'upcoming'
}

export const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const
