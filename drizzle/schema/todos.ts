import {
	check,
	date,
	index,
	integer,
	pgTable,
	text,
	boolean,
	timestamp,
	uuid,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { createdAt, id, updatedAt } from '../schemaHelpers'
import { BudgetsTable } from './budgets'
import { InventoryItemsTable } from './inventory'
import { LoansTable } from './loans'

export type TodoPriority = 'low' | 'medium' | 'high'
export type TodoRecurrence =
	'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly'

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
		/** Repeats when completed: the due date moves on instead (needs a due date). */
		recurrence: text('recurrence').$type<TodoRecurrence>(),
		/** What the task is about (at most one; cleared if the target is deleted). */
		loanId: uuid('loan_id').references(() => LoansTable.id, {
			onDelete: 'set null',
		}),
		budgetId: uuid('budget_id').references(() => BudgetsTable.id, {
			onDelete: 'set null',
		}),
		inventoryItemId: uuid('inventory_item_id').references(
			() => InventoryItemsTable.id,
			{ onDelete: 'set null' },
		),
		/** Manual order, lowest first; ties fall back to newest first. */
		position: integer('position').notNull().default(0),
		createdAt,
		updatedAt,
	},
	table => [
		index('todos.clerk_user_id_index').on(table.clerkUserId),
		check(
			'todos.at_most_one_link',
			sql`num_nonnulls(${table.loanId}, ${table.budgetId}, ${table.inventoryItemId}) <= 1`,
		),
		index('todos.loan_id_index').on(table.loanId),
		index('todos.budget_id_index').on(table.budgetId),
		index('todos.inventory_item_id_index').on(table.inventoryItemId),
		index('todos.user_completed_position_index').on(
			table.clerkUserId,
			table.completed,
			table.position,
		),
	],
)
