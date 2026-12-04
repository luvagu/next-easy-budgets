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
		// Optional calendar dates as `YYYY-MM-DD` (see lib/dates.ts).
		dueDate: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/, message)
			.nullable(),
		settlementDate: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/, message)
			.nullable(),
		scheduleType: z.enum(['none', 'monthly', 'interval']),
		scheduleValue: z.number().int().nullable(),
	})
}

export const getBudgetEntrySchema = (message = 'Required') =>
	getGenericEntryTypes(message).pick({
		name: true,
		totalQuota: true,
		bgColor: true,
	})

/**
 * Fields of a loan; used as is when editing (an old date stays valid).
 * `dueDate` is the first installment due date of an "every N days" schedule;
 * for the other schedules the server works the next due date out.
 */
export const getLoanEntrySchema = (
	message = 'Required',
	dateOrderMessage = 'Next due date cannot be after the pay off date',
) =>
	getGenericEntryTypes(message)
		.pick({
			name: true,
			totalDebt: true,
			bgColor: true,
			isAgainst: true,
			dueDate: true,
			settlementDate: true,
			scheduleType: true,
			scheduleValue: true,
		})
		.superRefine((loan, ctx) => {
			const { scheduleType, scheduleValue } = loan

			if (scheduleType === 'monthly') {
				if (scheduleValue == null || scheduleValue < 1 || scheduleValue > 31) {
					ctx.addIssue({
						code: 'custom',
						message,
						path: ['scheduleValue'],
					})
				}
			}

			if (scheduleType === 'interval') {
				if (scheduleValue == null || scheduleValue < 1 || scheduleValue > 365) {
					ctx.addIssue({
						code: 'custom',
						message,
						path: ['scheduleValue'],
					})
				}

				if (
					loan.dueDate != null &&
					loan.settlementDate != null &&
					loan.dueDate > loan.settlementDate
				) {
					ctx.addIssue({
						code: 'custom',
						message: dateOrderMessage,
						path: ['dueDate'],
					})
				}
			}
		})

/** Creating a loan additionally rejects dates in the past. */
export const getCreateLoanEntrySchema = (
	message = 'Required',
	pastDateMessage = 'Due date cannot be in the past',
	dateOrderMessage?: string,
) =>
	getLoanEntrySchema(message, dateOrderMessage)
		.refine(
			({ settlementDate }) =>
				settlementDate == null || settlementDate >= todayDateString(),
			{ message: pastDateMessage, path: ['settlementDate'] },
		)
		.refine(
			({ scheduleType, dueDate }) =>
				scheduleType !== 'interval' ||
				dueDate == null ||
				dueDate >= todayDateString(),
			{ message: pastDateMessage, path: ['dueDate'] },
		)

/**
 * A name and an amount. `nameOptional` (installments) lets the name stay
 * blank; the server then saves a default name.
 */
export const getEntryItemSchema = (
	message = 'Required',
	{ nameOptional = false }: { nameOptional?: boolean } = {},
) => {
	const schema = getGenericEntryTypes(message).pick({
		name: true,
		amount: true,
	})

	if (!nameOptional) return schema

	return schema.extend({
		name: z
			.string()
			.trim()
			.refine(name => name === '' || name.length >= 3, message),
	})
}

export const getEntryItemsSchema = (message = 'Required') =>
	z.object({
		items: z.array(
			z.object({
				id: z.string().min(1, message),
				name: z.string().trim().min(3, message),
				amount: z.number().positive(message),
				// Scheduled installments (amortization table) only
				dueDate: z
					.string()
					.regex(/^\d{4}-\d{2}-\d{2}$/, message)
					.optional(),
				paidOn: z
					.string()
					.regex(/^\d{4}-\d{2}-\d{2}$/, message)
					.nullable()
					.optional(),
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
