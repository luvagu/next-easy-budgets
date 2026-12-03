'use client'

import {
	useEffect,
	useMemo,
	useOptimistic,
	useRef,
	useState,
	useTransition,
} from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl'
import {
	AudioLinesIcon,
	CalendarIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronUpIcon,
	CircleCheckBigIcon,
	FlagIcon,
	HandCoinsIcon,
	PackageIcon,
	RepeatIcon,
	WalletIcon,
	ListChecksIcon,
	NotebookPenIcon,
	StickyNoteIcon,
	PencilIcon,
	PlusIcon,
	SearchIcon,
	Trash2Icon,
	XIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { Item } from '@/components/ui/item'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ButtonGroup } from '@/components/ui/button-group'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Card } from '@/components/ui/card'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from '@/components/ui/input-group'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from '@/components/ui/tooltip'
import { Field, FieldError, FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'
import { SegmentedControl } from '@/features/shared/components/SegmentedControl'
import { getAddTodoSchema } from '@/features/shared/schemas/entries'
import { normalizeSearch } from '@/lib/entryStatus'
import { parseDateString, todayDateString } from '@/lib/dates'
import { Link } from '@/i18n/navigation'
import { linkHref, type TodoLink } from '../lib/links'
import { nextOccurrence } from '../lib/recurrence'
import { cn } from '@/lib/utils'
import { PasteTasksDialog } from './PasteTasksDialog'
import { TodoDetailsSheet } from './TodoDetailsSheet'
import { isMultiLine, parsePastedTasks, type PastedTasks } from '../lib/paste'
import { getDueStatus, PRIORITY_RANK, type DueStatus } from '../lib/due'
import type { Todo, TodoDetails } from '../lib/types'
import {
	clearCompletedTodos,
	createTodo,
	createTodos,
	deleteTodos,
	moveTodo,
	restoreTodos,
	setTodosCompleted,
	updateTodo,
	type TodoSnapshot,
} from '@/features/todos/actions/todos'

type Filter = 'all' | 'open' | 'done'
type Sort = 'manual' | 'newest' | 'oldest' | 'az' | 'due' | 'priority'

type OptimisticAction =
	| { type: 'add'; todo: Todo }
	| { type: 'complete'; ids: string[]; completed: boolean; today: string }
	| { type: 'remove'; ids: string[] }
	| { type: 'rename'; id: string; name: string }
	| { type: 'details'; id: string; details: TodoDetails }
	| { type: 'move'; id: string; direction: 'up' | 'down' }

function reduceTodos(todos: Todo[], action: OptimisticAction): Todo[] {
	switch (action.type) {
		case 'add':
			return [...todos, action.todo]
		case 'complete':
			return todos.map(todo => {
				if (!action.ids.includes(todo.id)) return todo
				// A repeating task is not finished: its due date moves on (as on the server)
				if (action.completed && todo.recurrence && todo.dueDate) {
					return {
						...todo,
						dueDate: nextOccurrence(
							todo.dueDate,
							todo.recurrence,
							action.today,
						),
					}
				}

				return { ...todo, completed: action.completed }
			})
		case 'remove':
			return todos.filter(todo => !action.ids.includes(todo.id))
		case 'rename':
			return todos.map(todo =>
				todo.id === action.id ? { ...todo, name: action.name } : todo,
			)
		case 'details':
			return todos.map(todo =>
				todo.id === action.id
					? {
							...todo,
							...action.details,
							recurrence: action.details.dueDate
								? action.details.recurrence
								: null,
						}
					: todo,
			)
		case 'move': {
			// Same rewrite the server does: swap with the neighbour, renumber
			const ids = [...todos].sort(byManualOrder).map(todo => todo.id)
			const from = ids.indexOf(action.id)
			const to = action.direction === 'up' ? from - 1 : from + 1
			if (from < 0 || to < 0 || to >= ids.length) return todos
			;[ids[from], ids[to]] = [ids[to], ids[from]]

			return todos.map(todo => ({ ...todo, position: ids.indexOf(todo.id) }))
		}
	}
}

/** Manual order: lowest position first, ties newest first. */
function byManualOrder(a: Todo, b: Todo) {
	return (
		a.position - b.position ||
		b.createdAt.getTime() - a.createdAt.getTime() ||
		a.id.localeCompare(b.id)
	)
}

type GroupKey = 'overdue' | 'today' | 'upcoming' | 'no_date' | 'done'

const GROUP_LABELS = {
	overdue: 'group_overdue',
	today: 'group_today',
	upcoming: 'group_upcoming',
	no_date: 'group_no_date',
	done: 'group_done',
} as const satisfies Record<GroupKey, string>

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MIN_NAME_LENGTH = 3

export function TodosClient({ todosLis }: { todosLis: Todo[] }) {
	const t = useTranslations('todos')
	const locale = useLocale()
	const now = useNow()
	const format = useFormatter()

	// Optimistic list: changes show at once and are replaced by the server's
	// list when the action finishes (or roll back if it fails)
	const [todos, applyOptimistic] = useOptimistic(todosLis, reduceTodos)
	const [, startTransition] = useTransition()

	const [voiceEnabled, setVoiceEnabled] = useState(false)
	const recognitionRef = useRef<SpeechRecognition | null>(null)
	const tempCounter = useRef(0)
	const composerRef = useRef<HTMLInputElement | null>(null)
	const searchRef = useRef<HTMLInputElement | null>(null)
	const [pasted, setPasted] = useState<PastedTasks | null>(null)

	const [filter, setFilter] = useState<Filter>('all')
	const [search, setSearch] = useState('')
	const [sort, setSort] = useState<Sort>('manual')
	const [editingId, setEditingId] = useState<string | null>(null)
	const [draft, setDraft] = useState('')
	const [detailsTodo, setDetailsTodo] = useState<Todo | null>(null)
	const [selectMode, setSelectMode] = useState(false)
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

	const AddTodoSchema = useMemo(
		() => getAddTodoSchema(t('error_task_min')),
		[t],
	)

	const form = useForm<z.infer<typeof AddTodoSchema>>({
		resolver: zodResolver(AddTodoSchema),
		defaultValues: { name: '' },
	})

	// ─── Actions ────────────────────────────────────────────────

	function onSubmit(data: z.infer<typeof AddTodoSchema>) {
		const name = data.name.trim()
		if (name.length < MIN_NAME_LENGTH) {
			form.setError('name', { message: t('error_task_min') })
			return
		}

		tempCounter.current += 1
		const stamp = new Date()
		form.reset()

		startTransition(async () => {
			applyOptimistic({
				type: 'add',
				todo: {
					id: `tmp-${tempCounter.current}`,
					name,
					completed: false,
					dueDate: null,
					priority: 'medium',
					notes: null,
					recurrence: null,
					link: null,
					completedAt: null,
					position: Math.min(0, ...todos.map(todo => todo.position)) - 1,
					createdAt: stamp,
					updatedAt: stamp,
				},
			})
			const { error, message } = await createTodo({ name })

			if (error) {
				toast.error(message)
				// Give the text back so nothing typed is lost
				form.setValue('name', name)
			}
		})
	}

	/** Pasted list: one task per line, at the top in the order pasted. */
	function addPasted(names: string[]) {
		setPasted(null)
		if (names.length === 0) return

		const stamp = new Date()
		const top = Math.min(0, ...todos.map(todo => todo.position))

		startTransition(async () => {
			names.forEach((name, index) => {
				tempCounter.current += 1
				applyOptimistic({
					type: 'add',
					todo: {
						id: `tmp-${tempCounter.current}`,
						name,
						completed: false,
						dueDate: null,
						priority: 'medium',
						notes: null,
						recurrence: null,
						link: null,
						completedAt: null,
						position: top - names.length + index,
						createdAt: stamp,
						updatedAt: stamp,
					},
				})
			})
			const { error, message } = await createTodos(names)

			if (error) toast.error(message)
			else toast.success(message)
		})
	}

	function toggle(todo: Todo, completed: boolean) {
		const today = todayDateString()

		startTransition(async () => {
			applyOptimistic({ type: 'complete', ids: [todo.id], completed, today })
			const { error, message, rolledTo } = await updateTodo(
				todo.id,
				{ completed },
				today,
			)

			if (error) {
				toast.error(message)
				return
			}

			// A repeating task stays open on its next date: say so, and allow undo
			if (rolledTo) {
				toast(
					t('toast_repeated', {
						date: format.dateTime(parseDateString(rolledTo), {
							month: 'short',
							day: 'numeric',
						}),
					}),
					{
						duration: 8000,
						action: {
							label: t('label_undo'),
							onClick: () =>
								startTransition(async () => {
									const result = await updateTodo(todo.id, {
										dueDate: todo.dueDate,
									})
									if (result.error) toast.error(result.message)
								}),
						},
					},
				)
			}
		})
	}

	function rename(todo: Todo, name: string) {
		const next = name.trim()
		setEditingId(null)

		if (next.length < MIN_NAME_LENGTH || next === todo.name) return

		startTransition(async () => {
			applyOptimistic({ type: 'rename', id: todo.id, name: next })
			const { error, message } = await updateTodo(todo.id, { name: next })

			if (error) toast.error(message)
		})
	}

	function saveDetails(todo: Todo, details: TodoDetails) {
		startTransition(async () => {
			applyOptimistic({ type: 'details', id: todo.id, details })
			const { error, message } = await updateTodo(todo.id, details)

			if (error) toast.error(message)
		})
	}

	// After a move the row is re-inserted: keep keyboard focus on its button
	const [focusMove, setFocusMove] = useState<{
		id: string
		direction: 'up' | 'down'
	} | null>(null)

	function move(todo: Todo, direction: 'up' | 'down') {
		setFocusMove({ id: todo.id, direction })

		startTransition(async () => {
			applyOptimistic({ type: 'move', id: todo.id, direction })
			const { error, message } = await moveTodo(todo.id, direction)

			if (error) toast.error(message)
		})
	}

	// Undo puts the deleted tasks back with their id, state and order
	function undo(snapshots: TodoSnapshot[]) {
		startTransition(async () => {
			const { error, message } = await restoreTodos(snapshots)

			if (error) toast.error(message)
		})
	}

	function offerUndo(deleted: TodoSnapshot[]) {
		toast(
			deleted.length === 1
				? t('toast_deleted', { name: deleted[0].name })
				: t('toast_deleted_many', { count: deleted.length }),
			{
				duration: 8000,
				action: { label: t('label_undo'), onClick: () => undo(deleted) },
			},
		)
	}

	function remove(ids: string[]) {
		startTransition(async () => {
			applyOptimistic({ type: 'remove', ids })
			const { error, message, deleted } = await deleteTodos(ids)

			if (error) {
				toast.error(message)
				return
			}
			offerUndo(deleted)
		})
	}

	function clearCompleted() {
		startTransition(async () => {
			applyOptimistic({
				type: 'remove',
				ids: todos.filter(todo => todo.completed).map(todo => todo.id),
			})
			const { error, message, deleted } = await clearCompletedTodos()

			if (error) {
				toast.error(message)
				return
			}
			if (deleted.length > 0) offerUndo(deleted)
		})
	}

	function bulkComplete(completed: boolean) {
		const ids = [...selectedIds]
		const today = todayDateString()
		stopSelecting()

		startTransition(async () => {
			applyOptimistic({ type: 'complete', ids, completed, today })
			const { error, message, rolled } = await setTodosCompleted(
				ids,
				completed,
				today,
			)

			if (error) toast.error(message)
			else if (rolled > 0) toast(t('toast_repeated_many', { count: rolled }))
		})
	}

	function bulkDelete() {
		const ids = [...selectedIds]
		stopSelecting()
		remove(ids)
	}

	// ─── Selection ──────────────────────────────────────────────

	function stopSelecting() {
		setSelectMode(false)
		setSelectedIds(new Set())
	}

	// ─── Derived list ───────────────────────────────────────────

	const query = normalizeSearch(search)

	const matching = useMemo(
		() =>
			query === ''
				? todos
				: todos.filter(todo => normalizeSearch(todo.name).includes(query)),
		[todos, query],
	)

	const openCount = matching.filter(todo => !todo.completed).length
	const doneCount = matching.length - openCount

	const visible = useMemo(() => {
		const rows = matching.filter(todo =>
			filter === 'all'
				? true
				: filter === 'done'
					? todo.completed
					: !todo.completed,
		)

		return rows.sort((a, b) => {
			if (sort === 'manual') return byManualOrder(a, b)
			if (sort === 'az') {
				return (
					a.name.localeCompare(b.name, locale, { sensitivity: 'base' }) ||
					a.id.localeCompare(b.id)
				)
			}
			if (sort === 'due') {
				// Soonest first; tasks without a date last
				if (a.dueDate !== b.dueDate) {
					if (a.dueDate == null) return 1
					if (b.dueDate == null) return -1

					return a.dueDate.localeCompare(b.dueDate)
				}

				return byManualOrder(a, b)
			}
			if (sort === 'priority') {
				return (
					PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
					byManualOrder(a, b)
				)
			}
			const diff = a.createdAt.getTime() - b.createdAt.getTime()

			return (sort === 'newest' ? -diff : diff) || a.id.localeCompare(b.id)
		})
	}, [matching, filter, sort, locale])

	const totalOpen = todos.filter(todo => !todo.completed).length
	const totalDone = todos.length - totalOpen
	const doneThisWeek = todos.filter(
		todo =>
			todo.completed &&
			now.getTime() - (todo.completedAt ?? todo.updatedAt).getTime() <= WEEK_MS,
	).length
	const percentDone = todos.length > 0 ? (totalDone / todos.length) * 100 : 0

	const allShownSelected =
		visible.length > 0 && visible.every(todo => selectedIds.has(todo.id))

	// After renaming, keyboard focus returns to the row's rename button
	const lastEditedId = useRef<string | null>(null)
	useEffect(() => {
		if (editingId != null) {
			lastEditedId.current = editingId
			return
		}
		if (lastEditedId.current) {
			document.getElementById(`rename-${lastEditedId.current}`)?.focus()
			lastEditedId.current = null
		}
	}, [editingId])

	// Keyboard focus follows a moved row (its buttons are re-created in place)
	useEffect(() => {
		if (!focusMove) return
		const target =
			document.getElementById(`move-${focusMove.direction}-${focusMove.id}`) ??
			document.getElementById(`details-${focusMove.id}`)
		if (target instanceof HTMLButtonElement && !target.disabled) {
			target.focus()
		} else {
			document
				.getElementById(
					`move-${focusMove.direction === 'up' ? 'down' : 'up'}-${focusMove.id}`,
				)
				?.focus()
		}
	}, [focusMove, todos])

	// Shortcuts (outside fields and dialogs): n adds a task, / searches
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.metaKey || event.ctrlKey || event.altKey) return
			const key = event.key.toLowerCase()
			if (key !== 'n' && key !== '/') return

			const target = event.target
			if (
				target instanceof Element &&
				target.closest(
					'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [role="combobox"]',
				)
			) {
				return
			}

			const input = key === 'n' ? composerRef.current : searchRef.current
			if (input == null || input.disabled) return
			event.preventDefault()
			input.focus()
		}
		document.addEventListener('keydown', onKeyDown)
		return () => document.removeEventListener('keydown', onKeyDown)
	}, [])

	// ─── Voice input (unchanged behaviour) ──────────────────────

	const handleOnListening = () => {
		if (typeof window !== 'undefined') {
			if (voiceEnabled && recognitionRef.current) {
				recognitionRef.current.stop()
				setVoiceEnabled(false)
				return
			}

			// Check for browser compatibility (vendor prefix for Safari)
			const SpeechRecognition: typeof window.SpeechRecognition =
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				window.SpeechRecognition || (window as any).webkitSpeechRecognition

			if (SpeechRecognition) {
				recognitionRef.current = new SpeechRecognition()
				const recognition = recognitionRef.current

				recognition.continuous = false // Set to true for continuous recognition
				recognition.interimResults = true // Get interim results as speech is recognized
				recognition.lang = locale ?? 'en-US'

				recognition.onstart = () => {
					setVoiceEnabled(true)
					toast(t('alert_listening'))
				}

				recognition.onresult = event => {
					let interimTranscript = ''
					let finalTranscript = ''

					for (let i = event.resultIndex; i < event.results.length; ++i) {
						const result = event.results[i]
						if (result.isFinal) {
							finalTranscript += result[0].transcript
						} else {
							interimTranscript += result[0].transcript
						}
					}

					form.setValue('name', finalTranscript || interimTranscript)
				}

				recognition.onend = () => {
					setVoiceEnabled(false)
					form.handleSubmit(onSubmit)()

					toast(t('alert_listening_ended'))
				}

				recognition.onerror = event => {
					setVoiceEnabled(false)
					form.reset()

					toast.error(t('error_listening'), {
						description: JSON.stringify(event.error),
					})
				}

				recognition.start()
			} else {
				toast.warning(t('warning_unsupported_browser'))
			}
		}
	}

	// ─── Rows ───────────────────────────────────────────────────

	// Reordering only makes sense on the full list in manual order
	const canReorder =
		sort === 'manual' && filter === 'all' && query === '' && !selectMode

	function dueLabel(todo: Todo, status: DueStatus) {
		const date = format.dateTime(parseDateString(todo.dueDate ?? ''), {
			month: 'short',
			day: 'numeric',
		})

		if (status === 'overdue') return t('due_overdue', { date })
		if (status === 'today') return t('due_today')
		if (status === 'tomorrow') return t('due_tomorrow')

		return t('due_on', { date })
	}

	function renderTodo(todo: Todo, index: number) {
		const pending = todo.id.startsWith('tmp-')
		const isEditing = editingId === todo.id
		const nameId = `todo-name-${todo.id}`
		const dueStatus = getDueStatus(todo.dueDate, todo.completed)
		const hasMeta =
			todo.priority !== 'medium' ||
			todo.dueDate != null ||
			!!todo.notes ||
			todo.recurrence != null ||
			todo.link != null

		return (
			<li key={todo.id}>
				<Item
					variant='outline'
					size='sm'
					data-done={todo.completed}
					data-selected={selectedIds.has(todo.id)}
					className='min-h-11 flex-nowrap bg-card data-[done=true]:border-sky-600 data-[done=true]:bg-sky-50 data-[selected=true]:ring-2 data-[selected=true]:ring-ring dark:data-[done=true]:border-[#4aa8dc]/40 dark:data-[done=true]:bg-[#4aa8dc]/10'
				>
					{isEditing ? (
						<form
							className='flex min-w-0 flex-1 items-center gap-2'
							onSubmit={e => {
								e.preventDefault()
								rename(todo, draft)
							}}
						>
							<Input
								autoFocus
								value={draft}
								onChange={e => setDraft(e.target.value)}
								onKeyDown={e => {
									if (e.key === 'Escape') {
										e.stopPropagation()
										setEditingId(null)
									}
								}}
								aria-label={t('label_task_name')}
								className='h-9 min-w-0 flex-1'
								autoComplete='off'
							/>
							<Button
								type='submit'
								size='icon-sm'
								variant='outline'
								className='size-9'
								aria-label={t('label_save')}
							>
								<CheckIcon aria-hidden />
							</Button>
							<Button
								type='button'
								size='icon-sm'
								variant='outline'
								className='size-9'
								aria-label={t('label_cancel')}
								onClick={() => setEditingId(null)}
							>
								<XIcon aria-hidden />
							</Button>
						</form>
					) : (
						<>
							<Label
								className='flex min-h-11 min-w-0 flex-1 items-center gap-3 py-1'
								htmlFor={`todo-box-${todo.id}`}
							>
								{selectMode ? (
									<Checkbox
										id={`todo-box-${todo.id}`}
										checked={selectedIds.has(todo.id)}
										aria-labelledby={nameId}
										onCheckedChange={checked =>
											setSelectedIds(prev => {
												const next = new Set(prev)
												if (checked === true) next.add(todo.id)
												else next.delete(todo.id)
												return next
											})
										}
									/>
								) : (
									<Checkbox
										id={`todo-box-${todo.id}`}
										checked={todo.completed}
										disabled={pending}
										aria-labelledby={nameId}
										className='data-[state=checked]:border-sky-600 data-[state=checked]:bg-sky-600 data-[state=checked]:text-white dark:data-[state=checked]:border-[#4aa8dc] dark:data-[state=checked]:bg-[#4aa8dc] dark:data-[state=checked]:text-[#14171d]'
										onCheckedChange={checked => toggle(todo, checked === true)}
									/>
								)}
								<span className='flex min-w-0 flex-col gap-0.5'>
									<span
										id={nameId}
										className='min-w-0 break-words text-sm leading-snug font-medium group-data-[done=true]/item:line-through group-data-[done=true]/item:decoration-2 group-data-[done=true]/item:decoration-sky-600 dark:group-data-[done=true]/item:decoration-[#4aa8dc]'
									>
										{todo.name}
									</span>
									{hasMeta && (
										<span className='flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground'>
											{todo.priority !== 'medium' && (
												<span
													className={cn(
														'inline-flex items-center gap-1',
														todo.priority === 'high' &&
															'font-medium text-red-700 dark:text-[#f88684]',
													)}
												>
													<FlagIcon className='size-3' aria-hidden />
													{t('label_priority_flag', {
														priority: t(`priority_${todo.priority}`),
													})}
												</span>
											)}
											{todo.dueDate != null && (
												<span
													className={cn(
														'inline-flex items-center gap-1',
														dueStatus === 'overdue' &&
															'font-medium text-red-700 dark:text-[#f88684]',
														dueStatus === 'today' &&
															'font-medium text-amber-700 dark:text-[#ebbd57]',
													)}
												>
													<CalendarIcon className='size-3' aria-hidden />
													{dueLabel(todo, dueStatus)}
												</span>
											)}
											{todo.recurrence && (
												<span className='inline-flex items-center gap-1'>
													<RepeatIcon className='size-3' aria-hidden />
													<span className='sr-only'>{t('label_repeats')}</span>
													{t(`repeat_${todo.recurrence}`)}
												</span>
											)}
											{todo.link && <TaskLinkChip link={todo.link} />}
											{todo.notes && (
												<span className='inline-flex items-center gap-1'>
													<StickyNoteIcon className='size-3' aria-hidden />
													{t('label_has_notes')}
												</span>
											)}
										</span>
									)}
								</span>
							</Label>
							{!selectMode && (
								<div className='flex shrink-0 items-center gap-1'>
									{canReorder && (
										<>
											<Button
												id={`move-up-${todo.id}`}
												type='button'
												variant='ghost'
												size='icon-sm'
												className='size-9'
												disabled={pending || index === 0}
												aria-label={t('label_move_up', { name: todo.name })}
												onClick={() => move(todo, 'up')}
											>
												<ChevronUpIcon className='size-4' aria-hidden />
											</Button>
											<Button
												id={`move-down-${todo.id}`}
												type='button'
												variant='ghost'
												size='icon-sm'
												className='size-9'
												disabled={pending || index === visible.length - 1}
												aria-label={t('label_move_down', { name: todo.name })}
												onClick={() => move(todo, 'down')}
											>
												<ChevronDownIcon className='size-4' aria-hidden />
											</Button>
										</>
									)}
									<Button
										id={`details-${todo.id}`}
										type='button'
										variant='ghost'
										size='icon-sm'
										className='size-9'
										disabled={pending}
										aria-label={t('label_details', { name: todo.name })}
										onClick={() => setDetailsTodo(todo)}
									>
										<NotebookPenIcon className='size-4' aria-hidden />
									</Button>
									<Button
										id={`rename-${todo.id}`}
										type='button'
										variant='ghost'
										size='icon-sm'
										className='size-9'
										disabled={pending}
										aria-label={t('label_rename', {
											name: todo.name,
										})}
										onClick={() => {
											setDraft(todo.name)
											setEditingId(todo.id)
										}}
									>
										<PencilIcon className='size-4' aria-hidden />
									</Button>
									<Button
										type='button'
										variant='ghost'
										size='icon-sm'
										className='size-9 text-destructive hover:text-destructive'
										disabled={pending}
										aria-label={t('label_delete_task', {
											name: todo.name,
										})}
										onClick={() => remove([todo.id])}
									>
										<Trash2Icon className='size-4' aria-hidden />
									</Button>
								</div>
							)}
						</>
					)}
				</Item>
			</li>
		)
	}

	// Grouped by due date when sorting by it
	const dueGroups = useMemo(() => {
		if (sort !== 'due') return []
		const groups: { key: GroupKey; items: Todo[] }[] = [
			{ key: 'overdue', items: [] },
			{ key: 'today', items: [] },
			{ key: 'upcoming', items: [] },
			{ key: 'no_date', items: [] },
			{ key: 'done', items: [] },
		]
		for (const todo of visible) {
			const status = getDueStatus(todo.dueDate, todo.completed)
			const key = todo.completed
				? 'done'
				: status === 'overdue'
					? 'overdue'
					: status === 'today'
						? 'today'
						: status === 'none'
							? 'no_date'
							: 'upcoming'
			groups.find(group => group.key === key)?.items.push(todo)
		}

		return groups.filter(group => group.items.length > 0)
	}, [sort, visible])

	// ─── Render ─────────────────────────────────────────────────

	const isEmptyList = todos.length === 0

	return (
		<div className='flex w-full flex-col gap-4 pb-8'>
			{/* Composer: Enter adds the task */}
			<form onSubmit={form.handleSubmit(onSubmit)}>
				<FieldGroup>
					<ButtonGroup>
						<Controller
							name='name'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<ButtonGroup>
										<InputGroup className='bg-background'>
											<InputGroupInput
												{...field}
												ref={element => {
													field.ref(element)
													composerRef.current = element
												}}
												onPaste={event => {
													const text = event.clipboardData.getData('text')
													if (!isMultiLine(text)) return
													// A pasted list: offer one task per line
													event.preventDefault()
													setPasted(parsePastedTasks(text))
												}}
												aria-keyshortcuts='n'
												aria-label={t('label_add_task')}
												aria-invalid={fieldState.invalid}
												aria-describedby={
													fieldState.invalid ? 'todo-name-error' : undefined
												}
												name={field.name}
												placeholder={t(
													voiceEnabled
														? 'placeholder_say_todo'
														: 'placeholder_add_todo',
												)}
												disabled={voiceEnabled}
												autoComplete='off'
											/>
											<InputGroupAddon align='inline-end'>
												{field.value === '' && (
													<kbd
														aria-hidden
														className='pointer-events-none hidden h-5 items-center rounded border bg-muted px-1.5 font-mono text-xs text-muted-foreground md:inline-flex'
													>
														n
													</kbd>
												)}
												<Tooltip>
													<TooltipTrigger asChild>
														<InputGroupButton
															type='button'
															onClick={handleOnListening}
															size='icon-xs'
															data-active={voiceEnabled}
															className='data-[active=true]:bg-orange-100 data-[active=true]:text-orange-700 dark:data-[active=true]:bg-orange-800 dark:data-[active=true]:text-orange-100 data-[active=true]:animate-pulse motion-reduce:data-[active=true]:animate-none'
															aria-pressed={voiceEnabled}
															aria-label={t('label_voice_mode')}
														>
															<AudioLinesIcon />
														</InputGroupButton>
													</TooltipTrigger>
													<TooltipContent>
														{t('label_voice_mode')}
													</TooltipContent>
												</Tooltip>
											</InputGroupAddon>
										</InputGroup>
									</ButtonGroup>
									{fieldState.invalid && (
										<FieldError
											id='todo-name-error'
											errors={[fieldState.error]}
										/>
									)}
								</Field>
							)}
						/>
						<ButtonGroup>
							<Button
								variant='outline'
								size='icon'
								type='submit'
								aria-label={t('label_add_task')}
								disabled={voiceEnabled || form.formState.isSubmitting}
							>
								{form.formState.isSubmitting ? <Spinner /> : <PlusIcon />}
							</Button>
						</ButtonGroup>
					</ButtonGroup>
				</FieldGroup>
			</form>

			{isEmptyList ? (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ListChecksIcon />
						</EmptyMedia>
						<EmptyTitle>{t('empty_todos')}</EmptyTitle>
						<EmptyDescription>{t('get_started_todos')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<>
					{/* Summary */}
					<section
						aria-label={t('label_summary', {
							open: totalOpen,
							done: totalDone,
						})}
					>
						<div className='grid grid-cols-3 gap-2 sm:gap-3'>
							<Stat label={t('stat_open')} value={totalOpen} />
							<Stat label={t('stat_done')} value={totalDone} />
							<Stat label={t('stat_done_week')} value={doneThisWeek} />
						</div>
						<Progress
							value={percentDone}
							aria-label={t('label_progress', {
								done: totalDone,
								total: todos.length,
							})}
							className='mt-3 h-2'
							indicatorClassName='bg-sky-600 dark:bg-[#4aa8dc] motion-reduce:transition-none'
						/>
					</section>

					{/* Toolbar */}
					<div className='flex flex-wrap items-center gap-2'>
						<SegmentedControl
							label={t('label_filters')}
							value={filter}
							onChange={setFilter}
							options={[
								{ value: 'all', label: t('tab_all'), count: matching.length },
								{ value: 'open', label: t('tab_open'), count: openCount },
								{ value: 'done', label: t('tab_done'), count: doneCount },
							]}
						/>
						<div className='relative min-w-40 max-w-xs flex-1'>
							<SearchIcon
								aria-hidden
								className='absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground'
							/>
							<Input
								ref={searchRef}
								type='search'
								aria-keyshortcuts='/'
								value={search}
								onChange={e => setSearch(e.target.value)}
								aria-label={t('label_search')}
								placeholder={t('placeholder_search')}
								className='h-9 bg-background pl-8'
							/>
							{search === '' && (
								<kbd
									aria-hidden
									className='pointer-events-none absolute top-1/2 right-2 hidden h-5 -translate-y-1/2 items-center rounded border bg-muted px-1.5 font-mono text-xs text-muted-foreground md:inline-flex'
								>
									/
								</kbd>
							)}
						</div>
						<Select
							value={sort}
							onValueChange={value => setSort(value as Sort)}
						>
							<SelectTrigger
								size='sm'
								className='min-w-36 bg-background'
								aria-label={t('label_sort')}
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value='manual'>{t('sort_manual')}</SelectItem>
								<SelectItem value='due'>{t('sort_due')}</SelectItem>
								<SelectItem value='priority'>{t('sort_priority')}</SelectItem>
								<SelectItem value='newest'>{t('sort_newest')}</SelectItem>
								<SelectItem value='oldest'>{t('sort_oldest')}</SelectItem>
								<SelectItem value='az'>{t('sort_az')}</SelectItem>
							</SelectContent>
						</Select>
						<div className='ml-auto flex items-center gap-2'>
							{totalDone > 0 && !selectMode && (
								<Button variant='outline' size='sm' onClick={clearCompleted}>
									<Trash2Icon className='size-3.5' aria-hidden />
									{t('label_clear_completed')}
								</Button>
							)}
							<Button
								variant={selectMode ? 'secondary' : 'outline'}
								size='sm'
								aria-pressed={selectMode}
								onClick={() =>
									selectMode ? stopSelecting() : setSelectMode(true)
								}
							>
								<CircleCheckBigIcon className='size-3.5' aria-hidden />
								{selectMode ? t('label_stop_selecting') : t('label_select')}
							</Button>
						</div>
					</div>

					{/* Bulk bar (select mode) */}
					{selectMode && (
						<div
							role='toolbar'
							aria-label={t('label_selected', { count: selectedIds.size })}
							className='flex flex-wrap items-center gap-2 rounded-md border bg-muted px-3 py-2'
						>
							<div className='flex items-center gap-2'>
								<Checkbox
									id='todos-select-all'
									checked={
										allShownSelected
											? true
											: selectedIds.size > 0
												? 'indeterminate'
												: false
									}
									onCheckedChange={checked =>
										setSelectedIds(
											checked === true
												? new Set(visible.map(todo => todo.id))
												: new Set(),
										)
									}
								/>
								<Label htmlFor='todos-select-all' className='text-sm'>
									{t('label_select_all')}
								</Label>
							</div>
							<p role='status' className='text-sm font-medium tabular-nums'>
								{t('label_selected', { count: selectedIds.size })}
							</p>
							<div className='ml-auto flex flex-wrap gap-2'>
								<Button
									size='sm'
									variant='outline'
									disabled={selectedIds.size === 0}
									onClick={() => bulkComplete(true)}
								>
									<CheckIcon className='size-3.5' aria-hidden />
									{t('label_mark_done')}
								</Button>
								<Button
									size='sm'
									variant='outline'
									disabled={selectedIds.size === 0}
									onClick={() => bulkComplete(false)}
								>
									{t('label_mark_open')}
								</Button>
								<Button
									size='sm'
									variant='outline'
									className='text-destructive hover:text-destructive'
									disabled={selectedIds.size === 0}
									onClick={bulkDelete}
								>
									<Trash2Icon className='size-3.5' aria-hidden />
									{t('label_delete')}
								</Button>
							</div>
						</div>
					)}

					<p
						role='status'
						className='text-sm text-muted-foreground tabular-nums'
					>
						{t('label_showing', { count: visible.length })}
					</p>

					{visible.length === 0 ? (
						<Empty>
							<EmptyHeader>
								<EmptyMedia variant='icon'>
									<ListChecksIcon />
								</EmptyMedia>
								<EmptyTitle>
									{query !== ''
										? t('empty_search_title', { query: search.trim() })
										: filter === 'done'
											? t('empty_done_title')
											: t('empty_open_title')}
								</EmptyTitle>
								<EmptyDescription>
									{query !== ''
										? t('empty_search_desc')
										: filter === 'done'
											? t('empty_done_desc')
											: t('empty_open_desc')}
								</EmptyDescription>
							</EmptyHeader>
						</Empty>
					) : sort === 'due' ? (
						<div className='flex flex-col gap-4'>
							{dueGroups.map(group => (
								<section
									key={group.key}
									aria-labelledby={`todo-group-${group.key}`}
								>
									<h2
										id={`todo-group-${group.key}`}
										className='mb-2 flex items-center gap-2 text-sm font-semibold'
									>
										{t(GROUP_LABELS[group.key])}
										<span className='rounded-full border px-1.5 text-xs font-normal text-muted-foreground tabular-nums'>
											{group.items.length}
										</span>
									</h2>
									<ul className='flex flex-col gap-2'>
										{group.items.map((todo, index) => renderTodo(todo, index))}
									</ul>
								</section>
							))}
						</div>
					) : (
						<ul className='flex flex-col gap-2'>
							{visible.map((todo, index) => renderTodo(todo, index))}
						</ul>
					)}
				</>
			)}

			<PasteTasksDialog
				pasted={pasted}
				onCancel={() => {
					setPasted(null)
					composerRef.current?.focus()
				}}
				onConfirm={addPasted}
			/>

			<TodoDetailsSheet
				todo={detailsTodo}
				onClose={() => {
					const id = detailsTodo?.id
					setDetailsTodo(null)
					// The sheet's own focus return is skipped (it unmounts the row's button)
					if (id)
						setTimeout(
							() => document.getElementById(`details-${id}`)?.focus(),
							0,
						)
				}}
				onSave={saveDetails}
			/>
		</div>
	)
}

const LINK_ICON = {
	loan: HandCoinsIcon,
	budget: WalletIcon,
	inventory: PackageIcon,
} as const

/** The loan, budget or item a task is about, as a link to it. */
function TaskLinkChip({ link }: { link: TodoLink }) {
	const t = useTranslations('todos')
	const Icon = LINK_ICON[link.type]

	return (
		<Link
			href={linkHref(link)}
			className='inline-flex min-w-0 items-center gap-1 rounded-sm underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring'
		>
			<Icon className='size-3 shrink-0' aria-hidden />
			<span className='sr-only'>{t(`link_${link.type}`)}: </span>
			<span className='truncate'>{link.name}</span>
		</Link>
	)
}

function Stat({ label, value }: { label: string; value: number }) {
	return (
		<Card className='gap-1 px-3 py-3 shadow-none sm:px-4'>
			<p className='text-xs text-muted-foreground'>{label}</p>
			<p className='text-2xl font-semibold tabular-nums'>{value}</p>
		</Card>
	)
}
