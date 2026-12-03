/** Rounds a dollar amount to whole cents. */
export function roundCents(value: number) {
	return Math.round((value + Number.EPSILON) * 100) / 100
}
