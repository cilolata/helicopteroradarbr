import { useEffect, useRef } from 'react'
import type { FeatureCollection } from 'geojson'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { lerp } from '../../utils/format'
import { toLineGeoJson } from '../../utils/geo'
import { trackDark, trackLine } from '../../constants/Map'
import { POLL_MS } from '../../constants/AircraftMarker'

// Stable empty seed — react-map-gl only calls setData when this reference
// changes, so the RAF loop has exclusive write control after Source mount.
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

interface Props {
  trackPath: [number, number][]
}

/**
 * Renders the track polyline with its leading tip animated in sync with the
 * AircraftMarker lerp. When a new poll arrives both the helicopter icon and
 * the last track point slide from the previous position to the new one over
 * POLL_MS milliseconds, so the aircraft is always at the front of its trail.
 *
 * The animation bypasses React state: refs are updated on each path change and
 * a RAF loop writes directly to the native MapLibre GeoJSONSource via
 * `source.setData()`, keeping renders at zero per frame.
 */
export function TrackLayer({ trackPath }: Props) {
  const { current: mapRef } = useMap()

  // Written by the trackPath effect; read by the RAF loop — no setState needed.
  const stableRef    = useRef<[number, number][]>([])
  const fromRef      = useRef<[number, number] | null>(null)
  const toRef        = useRef<[number, number] | null>(null)
  const startRef     = useRef<number>(0)
  const lerpDoneRef  = useRef<boolean>(false)
  const rafRef       = useRef<number>()

  // Update lerp refs whenever the path gains a new point (new poll).
  useEffect(() => {
    if (trackPath.length < 2) {
      stableRef.current   = []
      fromRef.current     = null
      toRef.current       = null
      lerpDoneRef.current = true
      return
    }
    stableRef.current   = trackPath.slice(0, -1)
    fromRef.current     = trackPath[trackPath.length - 2]
    toRef.current       = trackPath[trackPath.length - 1]
    startRef.current    = performance.now()
    lerpDoneRef.current = false
  }, [trackPath])

  // RAF loop — writes directly to the native MapLibre source, zero React renders.
  // Stops updating after t reaches 1 (lerpDoneRef) to avoid redundant setData
  // calls during the idle window between polls.
  useEffect(() => {
    if (!mapRef) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map

    function tick() {
      if (!lerpDoneRef.current) {
        const source = map.getSource('track') as maplibregl.GeoJSONSource | undefined
        const from   = fromRef.current
        const to     = toRef.current
        const stable = stableRef.current

        if (source && from && to && stable.length >= 1) {
          const t   = Math.min((performance.now() - startRef.current) / POLL_MS, 1)
          const lat = lerp(from[0], to[0], t)
          const lon = lerp(from[1], to[1], t)
          source.setData(toLineGeoJson([...stable, [lat, lon]]))
          if (t >= 1) lerpDoneRef.current = true
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [mapRef])

  if (trackPath.length < 2) return null

  return (
    <Source id="track" type="geojson" data={EMPTY}>
      <Layer {...trackDark} />
      <Layer {...trackLine} />
    </Source>
  )
}
