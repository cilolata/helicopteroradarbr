import { useMemo } from 'react'
import { useBlocksQuery } from '../queries/useBlocksQuery'
import { buildBlockIndex, computeExposure } from '../utils/exposureUtils'
import type { Aircraft } from '../interfaces/aircraft'
import type { BlockIndex, ExposureResult } from '../utils/exposureUtils'

const ZERO: ExposureResult = { db60: 0, db70: 0, db80: 0 }

// Module-level singleton: built once when blocks load, shared across all callers.
let sharedIdx: BlockIndex | null = null

export function useExposure(aircrafts: Aircraft[]): ExposureResult {
  const { data: blocks } = useBlocksQuery()

  if (blocks && !sharedIdx) {
    sharedIdx = buildBlockIndex(blocks)
  }

  return useMemo(() => {
    if (!sharedIdx) return ZERO
    return computeExposure(aircrafts, sharedIdx)
  }, [aircrafts])
}
