import { auth } from '@clerk/nextjs/server'
import { getBudgets } from '@/features/budgets/db/budgets'
import { getLoans } from '@/features/loans/db/loans'
import { getTodos } from '@/features/todos/db/todos'
import { getItemsCount } from '@/features/inventory/db/items'
import { AppSidebar } from './AppSidebar'

/**
 * Fetches the section counts (all cached queries, shared with the section
 * pages) so the nav pills stay in sync. Archived entries are not counted.
 */
export async function SidebarWithCounts() {
	const { userId } = await auth()

	if (userId == null) return <AppSidebar counts={null} />

	const [budgets, loans, todos, inventory] = await Promise.all([
		getBudgets(userId),
		getLoans(userId),
		getTodos(userId),
		getItemsCount(userId),
	])

	return (
		<AppSidebar
			counts={{
				budgets: budgets.filter(budget => !budget.isArchived).length,
				loans: loans.filter(loan => !loan.isArchived).length,
				todos: todos.length,
				inventory,
			}}
		/>
	)
}
