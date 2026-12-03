import { isPostgresError } from '@/lib/utils'

/**
 * The Postgres error code of a failed query, or null. Drizzle wraps driver
 * errors, so the code can sit on the error or on its `cause`.
 */
export function getPgErrorCode(error: unknown): string | null {
	if (isPostgresError(error)) return error.code
	if (error instanceof Error && isPostgresError(error.cause)) {
		return error.cause.code
	}
	return null
}

/** Division by zero: raised on purpose by the stock guard in `registerSale`. */
export const PG_DIVISION_BY_ZERO = '22012'
/** Undefined function: for example `unaccent` when the extension is missing. */
export const PG_UNDEFINED_FUNCTION = '42883'
