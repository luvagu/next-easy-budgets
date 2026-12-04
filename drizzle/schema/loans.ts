import { CardBgColors } from '@/constants/types'
import { relations } from 'drizzle-orm'
import {
	index,
	pgTable,
	text,
	uuid,
	boolean,
	real,
	date,
	integer,
} from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from '../schemaHelpers'

export const LoansTable = pgTable(
	'loans',
	{
		id,
		clerkUserId: text('clerk_user_id').notNull(),
		name: text('name').notNull(),
		totalDebt: real('total_debt').notNull(),
		bgColor: text('bg_color').$type<CardBgColors>().notNull(),
		isAgainst: boolean('is_against').notNull(),
		isArchived: boolean('is_archived').notNull().default(false),
		installmensTotal: real('installmens_total').default(0),
		dueAmount: real('due_amount').default(0),
		/** Next installment due (moves on its own for a recurring schedule). */
		dueDate: date('due_date', { mode: 'string' }),
		/** "Pay off by": the date the whole loan should be settled. */
		settlementDate: date('settlement_date', { mode: 'string' }),
		scheduleType: text('schedule_type')
			.$type<'none' | 'monthly' | 'interval'>()
			.notNull()
			.default('none'),
		/** Day of the month (monthly) or number of days (interval). */
		scheduleValue: integer('schedule_value'),
		createdAt,
		updatedAt,
	},
	table => [index('loans.clerk_user_id_index').on(table.clerkUserId)],
)

export const loansRelations = relations(LoansTable, ({ many }) => ({
	loanInstallments: many(InstallmentsTable),
}))

export const InstallmentsTable = pgTable(
	'installments',
	{
		id,
		parentId: uuid('parent_id')
			.notNull()
			.references(() => LoansTable.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		amount: real('amount').notNull(),
		/**
		 * Scheduled installment (from an amortization table): the date it is due.
		 * Null for a payment made outside a schedule.
		 */
		dueDate: date('due_date', { mode: 'string' }),
		/** Only paid installments count toward the loan's paid total. */
		isPaid: boolean('is_paid').notNull().default(true),
		/** The day a scheduled installment was actually paid (null if unpaid or unknown). */
		paidOn: date('paid_on', { mode: 'string' }),
		/** Set once the due date is edited: the date the table originally had. */
		originalDueDate: date('original_due_date', { mode: 'string' }),
		createdAt,
		updatedAt,
	},
	table => [index('installments.parent_id_index').on(table.parentId)],
)

export const installmentsRelations = relations(
	InstallmentsTable,
	({ one }) => ({
		loan: one(LoansTable, {
			fields: [InstallmentsTable.parentId],
			references: [LoansTable.id],
		}),
	}),
)
