import { useCallback, useMemo, useState } from 'react'
import type { ItemFilters, ItemSelection } from '../db/items'

type State = {
	/** Ticked ids (kept when the page or the sort changes). */
	ids: Set<string>
	/** "Everything matching the filters" is selected; `excluded` are un-ticked. */
	all: boolean
	excluded: Set<string>
}

const EMPTY: State = { ids: new Set(), all: false, excluded: new Set() }

/**
 * Selection of inventory rows that survives page and sort changes. The caller
 * clears it when the filters change (the rows it points at are gone).
 * "All matching" is stored as a rule plus exceptions, so it needs no ids.
 */
export function useItemSelection(totalMatching: number) {
	const [state, setState] = useState<State>(EMPTY)

	const isSelected = useCallback(
		(id: string) => (state.all ? !state.excluded.has(id) : state.ids.has(id)),
		[state],
	)

	const setOne = useCallback((id: string, selected: boolean) => {
		setState(prev => {
			const key = prev.all ? 'excluded' : 'ids'
			const next = new Set(prev[key])
			// In "all" mode ticking means removing the exception
			if (selected !== prev.all) next.add(id)
			else next.delete(id)
			return { ...prev, [key]: next }
		})
	}, [])

	const setMany = useCallback((ids: string[], selected: boolean) => {
		setState(prev => {
			const key = prev.all ? 'excluded' : 'ids'
			const next = new Set(prev[key])
			for (const id of ids) {
				if (selected !== prev.all) next.add(id)
				else next.delete(id)
			}
			return { ...prev, [key]: next }
		})
	}, [])

	const selectAllMatching = useCallback(
		() => setState({ ids: new Set(), all: true, excluded: new Set() }),
		[],
	)
	const clear = useCallback(() => setState(EMPTY), [])

	const count = state.all
		? Math.max(0, totalMatching - state.excluded.size)
		: state.ids.size

	/** What the server needs to find the same items. */
	const toSelection = useCallback(
		(filters: ItemFilters): ItemSelection =>
			state.all
				? { filters, excludedIds: [...state.excluded] }
				: { ids: [...state.ids] },
		[state],
	)

	return useMemo(
		() => ({
			isSelected,
			setOne,
			setMany,
			selectAllMatching,
			clear,
			count,
			allMatching: state.all,
			toSelection,
		}),
		[
			isSelected,
			setOne,
			setMany,
			selectAllMatching,
			clear,
			count,
			state.all,
			toSelection,
		],
	)
}
