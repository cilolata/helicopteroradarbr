import { useEffect, useMemo, useRef } from 'react'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { Aircraft } from '../../interfaces/aircraft'
import { useTrackingStore } from '../../stores/trackingStore'

// São Paulo lat ≈ -23.55°, 70 dB isoline at ~630 m from helicopter.
// Pixel radius = meters * 2^zoom * 256 / (2π * 6378137 * cos(-23.55°))
//              = meters * 2^zoom / 143578
// At zoom 10: 630 m ≈ 4.5 px   zoom 14: ≈ 72 px   zoom 16: ≈ 288 px
function radiusExpr(meters: number) {
  const r10 = (meters * 1024) / 143578
  return ['interpolate', ['exponential', 2], ['zoom'], 10, r10, 11, r10 * 2]
}

// Stable module-level paint objects so react-map-gl never resets the opacity
// that the animation loop is writing via native setPaintProperty.
const INNER_PAINT = {
  'circle-radius': radiusExpr(210) as unknown as number,
  'circle-color': 'transparent' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#D20A2E',
  'circle-stroke-opacity': 0,
}
const MID_PAINT = {
  'circle-radius': radiusExpr(410) as unknown as number,
  'circle-color': 'transparent' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#D20A2E',
  'circle-stroke-opacity': 0,
}
const OUTER_PAINT = {
  'circle-radius': radiusExpr(630) as unknown as number,
  'circle-color': 'transparent' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#D20A2E',
  'circle-stroke-opacity': 0,
}

const RING_DEFS = [
  { id: 'noise-inner', paint: INNER_PAINT, peak: 0.80 },
  { id: 'noise-mid',   paint: MID_PAINT,   peak: 0.65 },
  { id: 'noise-outer', paint: OUTER_PAINT, peak: 0.45 },
]

export function NoiseLayer({ aircrafts }: { aircrafts: Aircraft[] }) {
  const trackedIcao = useTrackingStore(s => s.trackedIcao)
  const { current: mapRef } = useMap()
  const rafRef   = useRef<number>()
  const phaseRef = useRef(0)

  // Only the tracked aircraft gets noise rings
  const geoJson = useMemo(() => {
    const ac = aircrafts.find(a => a.icao_hex === trackedIcao)
    if (!ac || !ac.altitude || ac.altitude <= 0) {
      return { type: 'FeatureCollection' as const, features: [] }
    }
    return {
      type: 'FeatureCollection' as const,
      features: [{
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [ac.lon, ac.lat] },
        properties: {},
      }],
    }
  }, [aircrafts, trackedIcao])

  // Pulse animation via native setPaintProperty — bypasses React render cycle.
  // Wave propagates outward: inner ring leads, outer follows (each π/3 behind).
  useEffect(() => {
    if (!mapRef || !trackedIcao) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map

    function tick() {
      phaseRef.current += 0.02
      const p = phaseRef.current
      RING_DEFS.forEach(({ id, peak }, i) => {
        const v = Math.max(0, Math.sin(p - i * Math.PI / 3))
        if (map.getLayer(id)) {
          map.setPaintProperty(id, 'circle-stroke-opacity', v * peak)
        }
      })
      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [trackedIcao, mapRef])

  if (!trackedIcao) return null

  return (
    <Source id="noise-rings" type="geojson" data={geoJson}>
      {RING_DEFS.map(({ id, paint }) => (
        <Layer key={id} id={id} type="circle" paint={paint} />
      ))}
    </Source>
  )
}
