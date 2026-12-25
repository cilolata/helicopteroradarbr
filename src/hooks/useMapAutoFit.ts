import { useEffect, useRef } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import type { Aircraft } from '../interfaces/aircraft'

export function useMapAutoFit(aircrafts: Aircraft[]) {
  const { current: map } = useMap()
  const fitted = useRef(false)
  useEffect(() => {
    if (fitted.current || aircrafts.length === 0 || !map) return
    const lons = aircrafts.map((a) => a.lon)
    const lats = aircrafts.map((a) => a.lat)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(map as any).fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { maxZoom: 11, padding: 60 },
    )
    fitted.current = true
  }, [aircrafts, map])
}
