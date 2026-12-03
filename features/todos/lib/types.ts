import type { TodoPriority } from '../schemas/todos'

export type Todo = {
	id: string
	name: string
	completed: boolean
	/** `YYYY-MM-DD` or null. */
	dueDate: string | null
	priority: TodoPriority
	notes: string | null
	completedAt: Date | null
	position: number
	createdAt: Date
	updatedAt: Date
}

/** What the details sheet saves. */
export type TodoDetails = Pick<Todo, 'name' | 'dueDate' | 'priority' | 'notes'>
