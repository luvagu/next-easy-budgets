import type { TodoPriority } from '../schemas/todos'
import type { TodoLink } from './links'
import type { Recurrence } from './recurrence'

export type Todo = {
	id: string
	name: string
	completed: boolean
	/** `YYYY-MM-DD` or null. */
	dueDate: string | null
	priority: TodoPriority
	notes: string | null
	recurrence: Recurrence | null
	link: TodoLink | null
	completedAt: Date | null
	position: number
	createdAt: Date
	updatedAt: Date
}

/** What the details sheet saves. */
export type TodoDetails = Pick<
	Todo,
	'name' | 'dueDate' | 'priority' | 'notes' | 'recurrence' | 'link'
>
