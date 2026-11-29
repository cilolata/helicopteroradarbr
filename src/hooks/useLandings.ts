import { useEffect, useRef } from 'react'
import { Aircraft } from '../interfaces/aircraft'
import { Helipad } from '../interfaces/helipad'
import { RADIUS_M, MAX_ALT_M } from '../constants/useHelipads'
import { useHelipadUiStore } from '../stores/helipadUiStore'

function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R  = 6_371_000
  const dL = ((lat2 - lat1) * Math.PI) / 180
  const dl = ((lon2 - lon1) * Math.PI) / 180
  const a  =
    Math.sin(dL / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dl / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function useLandings(helipads: Helipad[], aircrafts: Aircraft[]) {
  const setLandingCounts = useHelipadUiStore((s) => s.setLandingCounts)
  const landedRef  = useRef<Map<number, Set<string>>>(new Map())
  const countsRef  = useRef<number[]>([])

  // Reset when helipad list first loads (count only changes if length does)
  useEffect(() => {
    if (!helipads.length) return
    countsRef.current = helipads.map(() => 0)
    landedRef.current = new Map()
    setLandingCounts([...countsRef.current])
  }, [helipads.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Increment counts when an aircraft enters a helipad radius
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
  }, [aircrafts]) // eslint-disable-line react-hooks/exhaustive-deps
}
