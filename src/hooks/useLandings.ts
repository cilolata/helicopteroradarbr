import { useEffect, useRef } from 'react'
import { MAX_ALT_M, RADIUS_M } from '../constants/useLandings'
import type { Aircraft } from '../interfaces/aircraft'
import type { Helipad } from '../interfaces/helipad'
import { useHelipadUiStore } from '../stores/helipadUiStore'
import { distanceM } from '../utils/helipadUtils'

export function useLandings(helipads: Helipad[], aircrafts: Aircraft[]) {
  const setLandingCounts = useHelipadUiStore((s) => s.setLandingCounts)
  const landedRef = useRef<Map<number, Set<string>>>(new Map())
  const countsRef = useRef<number[]>([])

  // Reset when helipad list first loads (count only changes if length does)
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional — only re-run when helipad count changes, not on element mutation
  useEffect(() => {
    if (!helipads.length) return
    countsRef.current = helipads.map(() => 0)
    landedRef.current = new Map()
    setLandingCounts([...countsRef.current])
  }, [helipads.length, setLandingCounts])

  // Increment counts when an aircraft enters a helipad radius
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional — helipads array identity isn't a trigger; re-run only when aircrafts or count changes
  useEffect(() => {
    if (!helipads.length || !aircrafts.length) return

    let changed = false
    helipads.forEach((hp, idx) => {
      if (!landedRef.current.has(idx)) landedRef.current.set(idx, new Set())
      const seen = landedRef.current.get(idx)!

      aircrafts.forEach((ac) => {
        if (seen.has(ac.icao_hex)) return
        const altM = ac.altitude != null ? ac.altitude * 0.3048 : null
        if (altM !== null && altM > MAX_ALT_M) return
        if (distanceM(ac.lat, ac.lon, hp.lat, hp.lon) <= RADIUS_M) {
          seen.add(ac.icao_hex)
          countsRef.current[idx] = (countsRef.current[idx] ?? 0) + 1
          changed = true
        }
      })
    })

    if (changed) setLandingCounts([...countsRef.current])
  }, [aircrafts, setLandingCounts, helipads.length])
}
