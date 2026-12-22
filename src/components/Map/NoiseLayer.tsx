import { useEffect, useMemo, useRef } from 'react'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { Aircraft } from '../../interfaces/aircraft'
import { useTrackingStore } from '../../stores/trackingStore'

// 70 dB isoline: ~630 m horizontal from helicopter at typical altitude
const MAX_RADIUS_M = 630
const MIN_RADIUS_M = 20   // ripple starts just outside the aircraft icon
const NUM_RIPPLES  = 4
const PERIOD_S     = 2.8  // seconds for one ripple to cross the full zone

// São Paulo latitude — used for metres→pixels conversion
const SP_LAT_COS = Math.cos(-23.55 * Math.PI / 180)

function metersToPixels(meters: number, zoom: number): number {
  return (meters * Math.pow(2, zoom) * 256) / (2 * Math.PI * 6378137 * SP_LAT_COS)
}

function radiusExpr(meters: number) {
  const r10 = metersToPixels(meters, 10)
  return ['interpolate', ['exponential', 2], ['zoom'], 10, r10, 11, r10 * 2] as unknown as number
}

const RIPPLE_IDS   = Array.from({ length: NUM_RIPPLES }, (_, i) => `noise-ripple-${i}`)
const RIPPLE_COLOR = '#FF3B30'

// Static paints — React never touches them after mount; RAF loop drives them
const RIPPLE_PAINT = {
  'circle-radius': 0,
  'circle-color': 'transparent' as const,
  'circle-stroke-width': 4,
  'circle-stroke-color': RIPPLE_COLOR,
  'circle-stroke-opacity': 0,
}

// Persistent boundary ring marks the max 70 dB isoline
const BOUNDARY_PAINT = {
  'circle-radius': radiusExpr(MAX_RADIUS_M),
  'circle-color': 'rgba(255,59,48,0.06)' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': RIPPLE_COLOR,
  'circle-stroke-opacity': 0.35,
}

export function NoiseLayer({ aircrafts }: { aircrafts: Aircraft[] }) {
  const trackedIcao = useTrackingStore(s => s.trackedIcao)
  const { current: mapRef } = useMap()
  const rafRef      = useRef<number>()
  const startRef    = useRef<number>(0)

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

  useEffect(() => {
    if (!mapRef || !trackedIcao) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map
    startRef.current = 0

    function tick(ts: number) {
      if (!startRef.current) startRef.current = ts
      const elapsed = (ts - startRef.current) / 1000

      const zoom   = map.getZoom()
      const maxPx  = metersToPixels(MAX_RADIUS_M, zoom)
      const minPx  = metersToPixels(MIN_RADIUS_M, zoom)
      const span   = maxPx - minPx

      RIPPLE_IDS.forEach((id, i) => {
        if (!map.getLayer(id)) return

        // Each ripple is evenly staggered across the period
        const phase = ((elapsed + i * PERIOD_S / NUM_RIPPLES) % PERIOD_S) / PERIOD_S

        const radius = minPx + phase * span

        // Bell curve: peaks mid-travel, silent at source and at boundary
        const opacity = Math.sin(phase * Math.PI) * 0.9

        // Thicker near source (punchy birth), thinner at boundary (wave thinning)
        const strokeWidth = 4 - phase * 2.5

        map.setPaintProperty(id, 'circle-radius',         radius)
        map.setPaintProperty(id, 'circle-stroke-opacity', opacity)
        map.setPaintProperty(id, 'circle-stroke-width',   strokeWidth)
      })

      // Boundary ring breathes very gently
      if (map.getLayer('noise-boundary')) {
        const pulse = 0.25 + 0.12 * Math.sin(elapsed * 1.4)
        map.setPaintProperty('noise-boundary', 'circle-stroke-opacity', pulse)
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [trackedIcao, mapRef])

  if (!trackedIcao) return null

  return (
    <Source id="noise-rings" type="geojson" data={geoJson}>
      {/* Filled zone — subtle blush to mark the entire 70 dB area */}
      <Layer
        id="noise-boundary"
        type="circle"
        paint={BOUNDARY_PAINT}
      />
      {/* Expanding ripple waves */}
      {RIPPLE_IDS.map(id => (
        <Layer key={id} id={id} type="circle" paint={RIPPLE_PAINT} />
      ))}
    </Source>
  )
}
