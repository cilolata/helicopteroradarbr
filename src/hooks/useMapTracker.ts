import { useEffect, useRef } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import type { Aircraft } from '../interfaces/aircraft'

export function useMapTracker(aircrafts: Aircraft[], trackedIcao: string | null) {
  const { current: map } = useMap()
  const prevIcao = useRef<string | null>(null)
  useEffect(() => {
    if (!map) return
    if (!trackedIcao) {
      prevIcao.current = null
      return
    }
    const ac = aircrafts.find((a) => a.icao_hex === trackedIcao)
    if (!ac) return
    const justSelected = prevIcao.current !== trackedIcao
    prevIcao.current = trackedIcao
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const m = map as any
    if (justSelected) {
      m.flyTo({ center: [ac.lon, ac.lat], zoom: 14, duration: 1400, essential: true })
    } else {
      m.easeTo({ center: [ac.lon, ac.lat], duration: 800 })
    }
  }, [aircrafts, trackedIcao, map])
}
