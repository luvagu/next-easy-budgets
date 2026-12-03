export const LINK_TYPES = ['loan', 'budget', 'inventory'] as const
export type LinkType = (typeof LINK_TYPES)[number]

/** What a task is about, with the name to show. */
export type TodoLink = { type: LinkType; id: string; name: string }

/** Where a link opens (without the locale). */
export function linkHref(link: Pick<TodoLink, 'type' | 'id' | 'name'>) {
	switch (link.type) {
		case 'loan':
			return `/dashboard/loan/${link.id}/edit`
		case 'budget':
			return `/dashboard/budget/${link.id}/edit`
		case 'inventory':
			// The inventory list reads ?q= as its search
			return `/dashboard/inventory?q=${encodeURIComponent(link.name)}`
	}
}
