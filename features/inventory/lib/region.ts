/** Features that only make sense in some regions. */
export type RegionFeature = 'replacementCost'

/** What the user chose: follow the detected country, or force a region. */
export type RegionSetting = 'auto' | 'VE' | 'other'

export const REGION_SETTINGS: RegionSetting[] = ['auto', 'VE', 'other']

/**
 * Features each country (ISO 3166-1 alpha-2) gets. A region that is not listed
 * has none of them. Add a country here to open its features up.
 */
const REGION_FEATURES: Record<string, RegionFeature[]> = {
	// Official (BCV) vs parallel rate: only meaningful in Venezuela
	VE: ['replacementCost'],
}

export function parseRegionSetting(value: unknown): RegionSetting {
	return REGION_SETTINGS.find(setting => setting === value) ?? 'auto'
}

/** The country whose features apply: the forced one, or the detected one. */
export function effectiveCountry(
	setting: RegionSetting,
	detected: string | null,
) {
	if (setting === 'auto') return detected
	if (setting === 'other') return null
	return setting
}

export function hasRegionFeature(
	feature: RegionFeature,
	setting: RegionSetting,
	detected: string | null,
) {
	const country = effectiveCountry(setting, detected)
	return country != null && !!REGION_FEATURES[country]?.includes(feature)
}
