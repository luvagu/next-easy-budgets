'use client'

import { useCallback, useEffect, useState } from 'react'
import { useUser } from '@clerk/nextjs'
import { getDetectedCountry } from '../actions/region'
import {
	effectiveCountry,
	hasRegionFeature,
	parseRegionSetting,
	type RegionFeature,
	type RegionSetting,
} from './region'

/**
 * Regional features: on by detected country, or forced by the user. The choice
 * is kept in the Clerk user's unsafe metadata (no database change), so it
 * follows the user across devices.
 */
export function useRegionFeatures() {
	const { user, isLoaded } = useUser()
	const [detected, setDetected] = useState<string | null>(null)
	const [detectionDone, setDetectionDone] = useState(false)

	useEffect(() => {
		getDetectedCountry()
			.then(setDetected)
			.catch(() => {})
			.finally(() => setDetectionDone(true))
	}, [])

	const setting = parseRegionSetting(user?.unsafeMetadata?.region)

	const setSetting = useCallback(
		async (value: RegionSetting) => {
			if (!user) return
			await user.update({
				unsafeMetadata: { ...user.unsafeMetadata, region: value },
			})
		},
		[user],
	)

	// Nothing is shown until both the setting and the detection are known
	const ready = isLoaded && detectionDone

	return {
		ready,
		detected,
		setting,
		setSetting,
		country: effectiveCountry(setting, detected),
		has: (feature: RegionFeature) =>
			ready && hasRegionFeature(feature, setting, detected),
	}
}
