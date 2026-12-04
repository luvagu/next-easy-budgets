/** "3 days early" / "2 days late" / "On time" for a payment `days` after (positive) its due date. */
export function paidTiming(
	days: number,
	t: (
		key: 'label_paid_early' | 'label_paid_late' | 'label_paid_on_time',
		values?: { days: number },
	) => string,
) {
	if (days === 0) return t('label_paid_on_time')

	return t(days < 0 ? 'label_paid_early' : 'label_paid_late', {
		days: Math.abs(days),
	})
}
