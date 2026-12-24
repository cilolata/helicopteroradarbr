import { useEffect, useRef } from 'react'
import type { FeatureCollection } from 'geojson'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { toLineGeoJson } from '../../utils/geo'
import { computeTrackRefs, computeTip } from '../../utils/trackTip'
import type { Point } from '../../utils/trackTip'
import { getAnimatedPosition } from '../../utils/animatedPositions'
import { trackDark, trackLine } from '../../constants/Map'
import { POLL_MS } from '../../constants/AircraftMarker'

// Stable empty seed — react-map-gl only calls setData when this reference
// changes, so the RAF loop has exclusive write control after Source mount.
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

interface Props {
  trackPath: Point[]
  trackedIcao: string | null
}

/**
 * Renders the track polyline with its leading tip animated in sync with the
 * AircraftMarker lerp. The tip's lerp starts from the animated-position
 * registry — the exact on-screen position of the icon — so tip and helicopter
 * move as one even when a poll arrives mid-animation (the old server-point
 * origin made the tip jump back behind the icon in that case).
 *
 * The animation bypasses React state: refs are updated on each path change and
 * a RAF loop writes directly to the native MapLibre GeoJSONSource via
 * `source.setData()`, keeping renders at zero per frame.
 */
export function TrackLayer({ trackPath, trackedIcao }: Props) {
  const { current: mapRef } = useMap()

  // Written by the trackPath effect; read by the RAF loop — no setState needed.
  const stableRef    = useRef<Point[]>([])
  const fromRef      = useRef<Point | null>(null)
  const toRef        = useRef<Point | null>(null)
  const startRef     = useRef<number>(0)
  const lerpDoneRef  = useRef<boolean>(false)
  const rafRef       = useRef<number>()

  // Update lerp refs whenever the path gains a new point (new poll).
  useEffect(() => {
    // Copy: the registry array is mutated in place by each marker frame.
    const p = trackedIcao ? getAnimatedPosition(trackedIcao) : undefined
    const animatedFrom: Point | undefined = p ? [p[0], p[1]] : undefined

    const { stable, from, to } = computeTrackRefs(trackPath, animatedFrom)
    stableRef.current   = stable
    fromRef.current     = from
    toRef.current       = to
    startRef.current    = performance.now()
    lerpDoneRef.current = from === null
  }, [trackPath, trackedIcao])

  // RAF loop — writes directly to the native MapLibre source, zero React renders.
  // Stops updating after t reaches 1 (lerpDoneRef) to avoid redundant setData
  // calls during the idle window between polls.
  useEffect(() => {
    if (!mapRef) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map

    function tick() {
      rafRef.current = requestAnimationFrame(tick)
      if (lerpDoneRef.current) return

      const source = map.getSource('track') as maplibregl.GeoJSONSource | undefined
      const from   = fromRef.current
      const to     = toRef.current
      const stable = stableRef.current
      if (!source || !from || !to || stable.length < 1) return

      const elapsed = performance.now() - startRef.current
      const tip     = computeTip(from, to, elapsed, POLL_MS)
      source.setData(toLineGeoJson([...stable, tip]))
      if (elapsed >= POLL_MS) lerpDoneRef.current = true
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
