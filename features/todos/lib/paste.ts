/** Most tasks one paste can add. */
export const MAX_PASTED_TASKS = 50
export const MIN_TASK_NAME = 3
export const MAX_TASK_NAME = 200

/** Bullets, numbers and checkboxes at the start of a pasted line. */
const LIST_MARKER = /^(?:(?:[-*•–—▪◦]|\d{1,3}[.)]|\[[ xX]?\]|☐|☑|✓)\s+)+/u

export type PastedTasks = {
	/** Names ready to add, in the order pasted. */
	names: string[]
	/** Non-empty lines dropped for being too short. */
	skipped: number
	/** Lines left out because of the limit. */
	truncated: boolean
}

/** Turns pasted text (a list from notes, chat or a spreadsheet column) into task names. */
export function parsePastedTasks(text: string): PastedTasks {
	const names: string[] = []
	let skipped = 0
	let truncated = false

	for (const line of text.split(/\r?\n/)) {
		const name = line
			.replace(LIST_MARKER, '')
			.replace(/\s+/g, ' ')
			.trim()
			.slice(0, MAX_TASK_NAME)
		if (name === '') continue

		if (name.length < MIN_TASK_NAME) {
			skipped++
			continue
		}
		if (names.length >= MAX_PASTED_TASKS) {
			truncated = true
			continue
		}
		names.push(name)
	}

	return { names, skipped, truncated }
}

/** True when the text has more than one non-empty line (worth offering a list). */
export function isMultiLine(text: string) {
	return text.split(/\r?\n/).filter(line => line.trim() !== '').length > 1
}
