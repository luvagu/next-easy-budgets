/** Lower case without accents, for client-side search ("cafe" finds "Café"). */
export function foldText(value: string) {
	return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}
