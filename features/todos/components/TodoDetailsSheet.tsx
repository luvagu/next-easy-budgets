'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from '@/components/ui/sheet'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import { SegmentedControl } from '@/features/shared/components/SegmentedControl'
import { RECURRENCES, type Recurrence } from '../lib/recurrence'
import type { TodoLink } from '../lib/links'
import { TaskLinkField } from './TaskLinkField'
import { addDaysToToday, todayDateString } from '@/lib/dates'
import { MAX_TODO_NOTES, type TodoPriority } from '../schemas/todos'
import type { Todo, TodoDetails } from '../lib/types'

const MIN_NAME_LENGTH = 3

/** Edit a task's name, due date, priority and notes in a side sheet. */
export function TodoDetailsSheet({
	todo,
	onClose,
	onSave,
}: {
	/** `null` keeps the sheet closed. */
	todo: Todo | null
	onClose: () => void
	onSave: (todo: Todo, details: TodoDetails) => void
}) {
	const t = useTranslations('todos')

	return (
		<Sheet open={todo != null} onOpenChange={open => !open && onClose()}>
			<SheetContent className='w-full gap-0 sm:max-w-md'>
				<SheetHeader>
					<SheetTitle>{t('details_title')}</SheetTitle>
					<SheetDescription>{t('details_desc')}</SheetDescription>
				</SheetHeader>
				{/* Keyed by task: the draft starts fresh for every task */}
				{todo && (
					<DetailsForm
						key={todo.id}
						todo={todo}
						onCancel={onClose}
						onSave={details => {
							onSave(todo, details)
							onClose()
						}}
					/>
				)}
			</SheetContent>
		</Sheet>
	)
}

function DetailsForm({
	todo,
	onCancel,
	onSave,
}: {
	todo: Todo
	onCancel: () => void
	onSave: (details: TodoDetails) => void
}) {
	const t = useTranslations('todos')
	const [name, setName] = useState(todo.name)
	const [dueDate, setDueDate] = useState(todo.dueDate ?? '')
	const [priority, setPriority] = useState<TodoPriority>(todo.priority)
	const [notes, setNotes] = useState(todo.notes ?? '')
	const [recurrence, setRecurrence] = useState<Recurrence | null>(
		todo.recurrence,
	)
	const [link, setLink] = useState<TodoLink | null>(todo.link)
	const [touched, setTouched] = useState(false)

	const nameError = name.trim().length < MIN_NAME_LENGTH
	const showNameError = touched && nameError

	return (
		<form
			noValidate
			className='flex flex-1 flex-col gap-5 overflow-y-auto px-4 pb-4'
			onSubmit={event => {
				event.preventDefault()
				setTouched(true)
				if (nameError) return

				onSave({
					name: name.trim(),
					dueDate: dueDate === '' ? null : dueDate,
					priority,
					notes: notes.trim() === '' ? null : notes,
					// A task cannot repeat without a due date
					recurrence: dueDate === '' ? null : recurrence,
					link,
				})
			}}
		>
			<div className='space-y-2'>
				<Label htmlFor='todo-details-name'>{t('label_task_name')}</Label>
				<Input
					id='todo-details-name'
					value={name}
					onChange={event => setName(event.target.value)}
					onBlur={() => setTouched(true)}
					aria-invalid={showNameError}
					aria-describedby={
						showNameError ? 'todo-details-name-error' : undefined
					}
					autoComplete='off'
				/>
				{showNameError && (
					<p id='todo-details-name-error' className='text-sm text-destructive'>
						{t('error_task_min')}
					</p>
				)}
			</div>

			<div className='space-y-2'>
				<Label htmlFor='todo-details-due'>{t('label_due_date')}</Label>
				<div className='flex flex-wrap items-center gap-2'>
					<Input
						id='todo-details-due'
						type='date'
						value={dueDate}
						onChange={event => setDueDate(event.target.value)}
						className='w-auto min-w-40'
					/>
					<Button
						type='button'
						size='sm'
						variant='outline'
						onClick={() => setDueDate(todayDateString())}
					>
						{t('label_today')}
					</Button>
					<Button
						type='button'
						size='sm'
						variant='outline'
						onClick={() => setDueDate(addDaysToToday(1))}
					>
						{t('label_tomorrow')}
					</Button>
					<Button
						type='button'
						size='sm'
						variant='outline'
						onClick={() => setDueDate(addDaysToToday(7))}
					>
						{t('label_next_week')}
					</Button>
					{dueDate !== '' && (
						<Button
							type='button'
							size='sm'
							variant='ghost'
							onClick={() => setDueDate('')}
						>
							{t('label_clear_date')}
						</Button>
					)}
				</div>
			</div>

			<div className='space-y-2'>
				<Label htmlFor='todo-details-repeat'>{t('label_repeat')}</Label>
				<Select
					value={dueDate === '' ? 'none' : (recurrence ?? 'none')}
					onValueChange={value =>
						setRecurrence(value === 'none' ? null : (value as Recurrence))
					}
					disabled={dueDate === ''}
				>
					<SelectTrigger id='todo-details-repeat' className='w-full'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value='none'>{t('repeat_none')}</SelectItem>
						{RECURRENCES.map(value => (
							<SelectItem key={value} value={value}>
								{t(`repeat_${value}`)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<p className='text-xs text-muted-foreground'>
					{dueDate === '' ? t('repeat_needs_date') : t('repeat_hint')}
				</p>
			</div>

			<div className='space-y-2'>
				<p
					id='todo-details-priority'
					className='text-sm leading-none font-medium'
				>
					{t('label_priority')}
				</p>
				<SegmentedControl
					label={t('label_priority')}
					value={priority}
					onChange={setPriority}
					options={[
						{ value: 'low', label: t('priority_low') },
						{ value: 'medium', label: t('priority_medium') },
						{ value: 'high', label: t('priority_high') },
					]}
				/>
			</div>

			<TaskLinkField value={link} onChange={setLink} />

			<div className='space-y-2'>
				{' '}
				<Label htmlFor='todo-details-notes'>{t('label_notes')}</Label>
				<Textarea
					id='todo-details-notes'
					value={notes}
					onChange={event => setNotes(event.target.value)}
					maxLength={MAX_TODO_NOTES}
					rows={6}
					placeholder={t('placeholder_notes')}
				/>
				<p className='text-right text-xs text-muted-foreground tabular-nums'>
					{t('label_notes_count', { count: notes.length, max: MAX_TODO_NOTES })}
				</p>
			</div>

			<SheetFooter className='mt-auto flex-col gap-2 p-0 sm:flex-row sm:justify-end'>
				<Button type='button' variant='ghost' onClick={onCancel}>
					{t('label_cancel')}
				</Button>
				<Button type='submit'>{t('label_save')}</Button>
			</SheetFooter>
		</form>
	)
}
