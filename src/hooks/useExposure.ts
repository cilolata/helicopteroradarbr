import { useMemo } from 'react'
import { useBlocksQuery } from '../queries/useBlocksQuery'
import { buildBlockIndex, computeExposure, computeAffectedDistricts } from '../utils/exposureUtils'
import type { Aircraft } from '../interfaces/aircraft'
import type { BlockIndex, ExposureResult, AffectedDistrict } from '../utils/exposureUtils'

const ZERO: ExposureResult = { db60: 0, db70: 0, db80: 0 }

// Module-level singleton: built once when blocks load, shared across all callers.
let sharedIdx: BlockIndex | null = null

function ensureIndex(blocks: Parameters<typeof buildBlockIndex>[0] | undefined) {
  if (blocks && !sharedIdx) sharedIdx = buildBlockIndex(blocks)
}

export function useExposure(aircrafts: Aircraft[]): ExposureResult {
  const { data: blocks } = useBlocksQuery()
  ensureIndex(blocks)

  return useMemo(() => {
    if (!sharedIdx) return ZERO
    return computeExposure(aircrafts, sharedIdx)
  }, [aircrafts])
}

export function useAffectedDistricts(ac: Aircraft): AffectedDistrict[] {
  const { data: blocks } = useBlocksQuery()
  ensureIndex(blocks)

  return useMemo(() => {
    if (!sharedIdx) return []
    return computeAffectedDistricts(ac, sharedIdx)
  }, [ac])
}
