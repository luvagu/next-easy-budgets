import {
	date,
	index,
	integer,
	pgTable,
	text,
	boolean,
	timestamp,
} from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from '../schemaHelpers'

export type TodoPriority = 'low' | 'medium' | 'high'

export const TodosTable = pgTable(
	'todos',
	{
		id,
		clerkUserId: text().notNull(),
		name: text().notNull(),
		completed: boolean().notNull().default(false),
		/** `YYYY-MM-DD` (no time of day). */
		dueDate: date('due_date', { mode: 'string' }),
		priority: text('priority')
			.$type<TodoPriority>()
			.notNull()
			.default('medium'),
		notes: text('notes'),
		/** When the task was last marked done (null while open). */
		completedAt: timestamp('completed_at', { withTimezone: true }),
		/** Manual order, lowest first; ties fall back to newest first. */
		position: integer('position').notNull().default(0),
		createdAt,
		updatedAt,
	},
	table => [
		index('todos.clerk_user_id_index').on(table.clerkUserId),
		index('todos.user_completed_position_index').on(
			table.clerkUserId,
			table.completed,
			table.position,
		),
	],
)
