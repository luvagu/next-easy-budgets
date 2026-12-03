import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'
import { getTodos } from '@/features/todos/db/todos'
import { TodosClient } from '@/features/todos/components/TodosClient'
import { SectionHeader } from '../_components/SectionHeader'

export default async function TodosPage() {
	const { userId, redirectToSignIn } = await auth()

	if (userId == null) {
		return redirectToSignIn()
	}

	const [todosLis, common] = await Promise.all([
		getTodos(userId),
		getTranslations('common'),
	])

	return (
		<>
			<SectionHeader title={common('label_todos')} />
			<TodosClient todosLis={todosLis} />
		</>
	)
}
