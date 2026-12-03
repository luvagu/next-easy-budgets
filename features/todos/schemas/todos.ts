import { z } from 'zod'
import { LINK_TYPES } from '../lib/links'
import { RECURRENCES } from '../lib/recurrence'

export const TODO_PRIORITIES = ['low', 'medium', 'high'] as const
export type TodoPriority = (typeof TODO_PRIORITIES)[number]

export const MAX_TODO_NOTES = 2000

/** Fields of a task that the details sheet can change (all optional). */
export const TodoDetailsSchema = z.object({
	name: z.string().trim().min(3),
	completed: z.boolean(),
	/** Calendar date as `YYYY-MM-DD`, or null for none (see lib/dates.ts). */
	dueDate: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.nullable(),
	priority: z.enum(TODO_PRIORITIES),
	notes: z.string().max(MAX_TODO_NOTES).nullable(),
	/** Repeats when completed (needs a due date). */
	recurrence: z.enum(RECURRENCES).nullable(),
	/** The loan, budget or inventory item the task is about. */
	link: z
		.object({ type: z.enum(LINK_TYPES), id: z.string().uuid() })
		.nullable(),
})

export const PartialTodoDetailsSchema = TodoDetailsSchema.partial().refine(
	data => !(data.recurrence != null && data.dueDate === null),
	{ message: 'A repeating task needs a due date', path: ['recurrence'] },
)
