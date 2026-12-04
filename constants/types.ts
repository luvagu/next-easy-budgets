import type { ScheduleType } from '@/lib/dates'
import type { ScheduledInfo } from '@/lib/entryStatus'

export const CARD_BG_COLORS = {
	white: [
		'bg-muted dark:bg-muted-foreground/25',
		'text-gray-700 dark:text-gray-300',
	],
	orange: [
		'bg-orange-100 dark:bg-orange-600/50',
		'text-orange-700 dark:text-orange-300',
	],
	yellow: [
		'bg-yellow-100 dark:bg-yellow-600/50',
		'text-yellow-700 dark:text-yellow-300',
	],
	lime: ['bg-lime-100 dark:bg-lime-600/50', 'text-lime-700 dark:text-lime-300'],
	emerald: [
		'bg-emerald-100 dark:bg-emerald-600/50',
		'text-emerald-700 dark:text-emerald-300',
	],
	green: [
		'bg-green-100 dark:bg-green-600/50',
		'text-green-700 dark:text-green-300',
	],
	cyan: ['bg-cyan-100 dark:bg-cyan-600/50', 'text-cyan-700 dark:text-cyan-300'],
	sky: ['bg-sky-100 dark:bg-sky-600/50', 'text-sky-700 dark:text-sky-300'],
	blue: ['bg-blue-100 dark:bg-blue-600/50', 'text-blue-700 dark:text-blue-300'],
	violet: [
		'bg-violet-100 dark:bg-violet-600/50',
		'text-violet-700 dark:text-violet-300',
	],
	pink: ['bg-pink-100 dark:bg-pink-600/50', 'text-pink-700 dark:text-pink-300'],
} as const

export type CardBgColors = keyof typeof CARD_BG_COLORS

export const ENTRY_TYPES = {
	BUDGET: 'budget',
	BUDGETS: 'budgets',
	EXPENSES: 'expenses',
	EXPENSE: 'expense',
	LOAN: 'loan',
	LOANS: 'loans',
	INSTALLMENTS: 'installments',
	INSTALLMENT: 'installment',
	TODOS: 'todos',
	INVENTORY: 'inventory',
} as const

export const TABS = {
	BUDGETS: ENTRY_TYPES.BUDGETS,
	LOANS: ENTRY_TYPES.LOANS,
	DETAILS: 'details',
	ITEMS: 'items',
	TODOS: 'todos',
	INVENTORY: ENTRY_TYPES.INVENTORY,
	FOR: 'for',
	AGAINST: 'against',
} as const

export type FormEntryType = typeof ENTRY_TYPES.BUDGET | typeof ENTRY_TYPES.LOAN

export type FormEntryItemType =
	typeof ENTRY_TYPES.EXPENSE | typeof ENTRY_TYPES.INSTALLMENT

export type NoEntryTypes = {
	type: typeof ENTRY_TYPES.BUDGET | typeof ENTRY_TYPES.LOAN
}

export type FormItemType =
	typeof ENTRY_TYPES.EXPENSE | typeof ENTRY_TYPES.INSTALLMENT

export type EntryTabs = typeof TABS.DETAILS | typeof TABS.ITEMS

export type DeleteEntry =
	| typeof ENTRY_TYPES.BUDGET
	| typeof ENTRY_TYPES.LOAN
	| typeof ENTRY_TYPES.EXPENSE
	| typeof ENTRY_TYPES.INSTALLMENT

export type SharedEntryFields = {
	id: string
	name: string
	totalQuota?: number | null
	totalDebt?: number | null
	isAgainst?: boolean | null
	expensesTotal?: number | null
	installmensTotal?: number | null
	availableQuota?: number | null
	dueAmount?: number | null
	dueDate?: string | null
	settlementDate?: string | null
	scheduleType?: ScheduleType
	scheduleValue?: number | null
	/** Loans with an amortization table: what is left to pay in it. */
	scheduled?: ScheduledInfo | null
	amount?: number | null
	bgColor: CardBgColors
	isArchived?: boolean
	createdAt?: Date
	updatedAt?: Date
}

export type LoanEntryFields = {
	id: string
	name: string
	totalDebt?: number | null
	isAgainst?: boolean | null
	installmensTotal?: number | null
	dueAmount?: number | null
	dueDate?: string | null
	settlementDate?: string | null
	scheduleType?: ScheduleType
	scheduleValue?: number | null
	bgColor: CardBgColors
	isArchived?: boolean
	createdAt?: Date
	updatedAt?: Date
}

export type GridEntriesArray = SharedEntryFields[]

export type BudgetEntryDetails = {
	id: string
	name: string
	bgColor: CardBgColors
	totalQuota: number
	expensesTotal?: number | null
	availableQuota?: number | null
	budgetExpenses: {
		id: string
		name: string
		createdAt: Date
		parentId: string
		amount: number
	}[]
}

export type UpdateBudgetEntry = {
	[ENTRY_TYPES.BUDGET]?: {
		id: string
		name: string
		bgColor: CardBgColors
		totalQuota: number
	}
}

export type LoanEntryDetails = {
	id: string
	name: string
	bgColor: CardBgColors
	totalDebt: number
	installmensTotal?: number | null
	dueAmount?: number | null
	isAgainst: boolean
	dueDate: string | null
	settlementDate: string | null
	scheduleType: ScheduleType
	scheduleValue: number | null
	isArchived?: boolean
	loanInstallments: {
		id: string
		name: string
		createdAt: Date
		parentId: string
		amount: number
		/** Scheduled installment: when it is due (null: a payment outside a schedule). */
		dueDate: string | null
		isPaid: boolean
		/** The day a scheduled installment was paid. */
		paidOn: string | null
		/** The table's date, once the due date has been edited. */
		originalDueDate: string | null
	}[]
}

export type UpdateLoanEntry = {
	[ENTRY_TYPES.LOAN]?: {
		id: string
		name: string
		bgColor: CardBgColors
		totalDebt: number
		isAgainst: boolean
		dueDate: string | null
		settlementDate: string | null
		scheduleType: ScheduleType
		scheduleValue: number | null
		/** Importing an amortization table is only offered while there are none. */
		loanInstallments?: { id: string }[]
	}
}

export type CreateEntryItem = {
	parentId: string
	entryItem: typeof ENTRY_TYPES.EXPENSE | typeof ENTRY_TYPES.INSTALLMENT
}

export type UpdateEntryItem = {
	entryItem: typeof ENTRY_TYPES.EXPENSE | typeof ENTRY_TYPES.INSTALLMENT
	parentId: string
	items: {
		id: string
		name: string
		amount: number
		createdAt: Date
		dueDate?: string | null
		isPaid?: boolean
		paidOn?: string | null
		originalDueDate?: string | null
	}[]
	entries?: { id: string; name: string }[]
}

export type MoveEntryItemsForm = {
	open: boolean
	setOpen: (isOpen: boolean) => void
	parentId: string
	/** Moving items is a budgets feature (expenses only). */
	entryItem: typeof ENTRY_TYPES.EXPENSE
	/** Items ticked when the dialog opens. */
	checkedItemIds?: string[]
	entries?: {
		id: string
		name: string
	}[]
	items?: {
		id: string
		name: string
	}[]
}

export type LoanTypeTabs = typeof TABS.FOR | typeof TABS.AGAINST

export type UserSettings = {
	selectedLoanTypeTab: LoanTypeTabs
}
