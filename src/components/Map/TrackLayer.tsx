import type * as maplibregl from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import { Layer, Source, useMap } from 'react-map-gl/maplibre'
import { POLL_MS } from '../../constants/AircraftMarker'
import { trackDark, trackLine } from '../../constants/Map'
import { EMPTY } from '../../constants/TrackLayer'
import { getAnimatedPosition } from '../../utils/animatedPositions'
import { toLineGeoJson } from '../../utils/geo'
import type { Point } from '../../utils/trackTip'
import { computeTip, computeTrackRefs } from '../../utils/trackTip'

interface Props {
  trackPath: Point[]
  trackedIcao: string | null
}

export function TrackLayer({ trackPath, trackedIcao }: Props) {
  const { current: mapRef } = useMap()

  const stableRef = useRef<Point[]>([])
  const fromRef = useRef<Point | null>(null)
  const toRef = useRef<Point | null>(null)
  const startRef = useRef<number>(0)
  const lerpDoneRef = useRef<boolean>(false)
  const rafRef = useRef<number>()

  // Update lerp refs whenever the path gains a new point (new poll).
  useEffect(() => {
    // Copy: the registry array is mutated in place by each lerp frame.
    const p = trackedIcao ? getAnimatedPosition(trackedIcao) : undefined
    const animatedFrom: Point | undefined = p ? [p[0], p[1]] : undefined

    const { stable, from, to } = computeTrackRefs(trackPath, animatedFrom)
    stableRef.current = stable
    fromRef.current = from
    toRef.current = to
    startRef.current = performance.now()
    lerpDoneRef.current = from === null
  }, [trackPath, trackedIcao])

  // RAF loop — stops after t=1 to avoid redundant setData between polls.
  useEffect(() => {
    if (!mapRef) return
    const map = (mapRef as any).getMap() as maplibregl.Map

    function tick() {
      rafRef.current = requestAnimationFrame(tick)
      if (lerpDoneRef.current) return

      const source = map.getSource('track') as maplibregl.GeoJSONSource | undefined
      const from = fromRef.current
      const to = toRef.current
      const stable = stableRef.current
      if (!source || !from || !to || stable.length < 1) return

      const elapsed = performance.now() - startRef.current
      const tip = computeTip(from, to, elapsed, POLL_MS)
      source.setData(toLineGeoJson([...stable, tip]))
      if (elapsed >= POLL_MS) lerpDoneRef.current = true
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [mapRef])

  if (trackPath.length < 2) return null

  return (
    <Source id="track" type="geojson" data={EMPTY}>
      <Layer {...trackDark} />
      <Layer {...trackLine} />
    </Source>
  )
}
