import { getGlobalTag, getIdTag } from '@/lib/dataCache'

export function getUsersGlobalTag() {
	return getGlobalTag('users')
}

export function getUserIdTag(id: string) {
	return getIdTag('users', id)
}
