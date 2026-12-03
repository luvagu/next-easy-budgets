import { z } from 'zod'
import { todayDateString } from '@/lib/dates'
import { getCardBgColorNames } from '@/lib/utils'

const getGenericEntryTypes = (message: string) => {
	return z.object({
		name: z.string().trim().min(3, message),
		amount: z.number().positive(message),
		totalQuota: z.number().positive(message),
		totalDebt: z.number().positive(message),
		bgColor: z.enum([...getCardBgColorNames()]),
		isAgainst: z.boolean(),
		// Optional calendar date as `YYYY-MM-DD` (see lib/dates.ts).
		dueDate: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/, message)
			.nullable(),
	})
}

export const getBudgetEntrySchema = (message = 'Required') =>
	getGenericEntryTypes(message).pick({
		name: true,
		totalQuota: true,
		bgColor: true,
	})

/** Fields of a loan; used as is when editing (an old due date stays valid). */
export const getLoanEntrySchema = (message = 'Required') =>
	getGenericEntryTypes(message).pick({
		name: true,
		totalDebt: true,
		bgColor: true,
		isAgainst: true,
		dueDate: true,
	})

/** Creating a loan additionally rejects a due date in the past. */
export const getCreateLoanEntrySchema = (
	message = 'Required',
	pastDateMessage = 'Due date cannot be in the past',
) =>
	getLoanEntrySchema(message).refine(
		({ dueDate }) => dueDate == null || dueDate >= todayDateString(),
		{ message: pastDateMessage, path: ['dueDate'] },
	)

export const getEntryItemSchema = (message = 'Required') =>
	getGenericEntryTypes(message).pick({
		name: true,
		amount: true,
	})

export const getEntryItemsSchema = (message = 'Required') =>
	z.object({
		items: z.array(
			z.object({
				id: z.string().min(1, message),
				name: z.string().trim().min(3, message),
				amount: z.number().positive(message),
			}),
		),
	})

export const getMoveItemsSchema = ({
	selectParentIdMessage = 'Required',
	selectItemMessage = 'Required',
}) =>
	z.object({
		newParentId: z.string().nonempty({
			message: selectParentIdMessage,
		}),
		items: z.array(z.string()).refine(value => value.some(item => item), {
			message: selectItemMessage,
		}),
	})

export const getAddTodoSchema = (message = 'Required') =>
	z.object({
		name: z.string().min(3, message),
		completed: z.boolean().optional(),
	})
