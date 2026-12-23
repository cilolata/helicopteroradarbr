import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { FeatureCollection, Feature, Point } from 'geojson'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { Aircraft } from '../../interfaces/aircraft'
import { metersToPixels, noiseRadiusM, phaseToColor } from '../../utils/noiseUtils'
import { lerp } from '../../utils/format'
import { POLL_MS } from '../../constants/AircraftMarker'
import { NoiseLegend } from './NoiseLegend'

const TARGET_DB   = 70   // dB(A) isoline shown as the outer boundary
const TARGET_75DB = 75
const TARGET_80DB = 80
const NUM_RIPPLES = 4
const PERIOD_S    = 2.8 // seconds for one ripple to cross the full zone

const RIPPLE_IDS = Array.from({ length: NUM_RIPPLES }, (_, i) => `noise-ripple-${i}`)

// Each ripple layer reads its per-feature animated radius from a GeoJSON property
// (r_px_0 … r_px_3). This lets each aircraft have a different physical radius while
// all ripples share the same colour / opacity / width set via setPaintProperty.
function makeRipplePaint(i: number) {
  return {
    'circle-radius': ['get', `r_px_${i}`] as unknown as number,
    'circle-color': 'transparent' as const,
    'circle-stroke-width': 4,
    'circle-stroke-color': '#FF1744',
    'circle-stroke-opacity': 0,
  }
}

// Static dB isoline contours — rendered beneath the animated ripples.
// Radii come from per-feature properties computed each RAF frame from noiseRadiusM().
const CONTOUR_80_PAINT = {
  'circle-radius': ['get', 'r80_px'] as unknown as number,
  'circle-color': 'rgba(255,101,0,0.06)' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#FF6500',
  'circle-stroke-opacity': 0.55,
}
const CONTOUR_75_PAINT = {
  'circle-radius': ['get', 'r75_px'] as unknown as number,
  'circle-color': 'rgba(255,160,0,0.05)' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#FFA000',
  'circle-stroke-opacity': 0.5,
}

// Outer 70 dB boundary — opacity still animated via setPaintProperty for a subtle pulse.
const BOUNDARY_PAINT = {
  'circle-radius': ['get', 'boundary_r_px'] as unknown as number,
  'circle-color': 'rgba(255,235,59,0.04)' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#FFEB3B',
  'circle-stroke-opacity': 0.35,
}

// Stable empty seed — react-map-gl only calls setData when this reference
// changes, so the RAF loop has exclusive write control after Source mount.
const EMPTY_GEO: FeatureCollection = { type: 'FeatureCollection', features: [] }

type AcPosState = {
  from: [number, number]
  to: [number, number]
  start: number
  hasAlt: boolean
  maxRadiusM: number  // 70 dB isoline radius in metres (0 = too high, no circles)
  r75m: number        // 75 dB isoline radius (metres)
  r80m: number        // 80 dB isoline radius (metres)
}

export function NoiseLayer({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: mapRef } = useMap()
  const rafRef    = useRef<number>()
  // Sentinel -1 means "not yet started"; 0 would be falsy and misleading.
  const startRef  = useRef<number>(-1)
  const posMapRef = useRef<Map<string, AcPosState>>(new Map())

  // Update per-aircraft lerp + noise radius on each poll.
  useEffect(() => {
    const posMap = posMapRef.current
    const now    = performance.now()
    const incoming = new Set(aircrafts.map(a => a.icao_hex))

    // Remove departed aircraft.
    for (const icao of posMap.keys()) {
      if (!incoming.has(icao)) posMap.delete(icao)
    }

    for (const ac of aircrafts) {
      const hasAlt     = !!(ac.altitude && ac.altitude > 0)
      const maxRadiusM = hasAlt ? noiseRadiusM(ac.altitude!, TARGET_DB)   : 0
      const r75m       = hasAlt ? noiseRadiusM(ac.altitude!, TARGET_75DB) : 0
      const r80m       = hasAlt ? noiseRadiusM(ac.altitude!, TARGET_80DB) : 0
      const existing   = posMap.get(ac.icao_hex)

      if (!existing) {
        posMap.set(ac.icao_hex, {
          from: [ac.lat, ac.lon],
          to:   [ac.lat, ac.lon],
          start: now - POLL_MS,
          hasAlt, maxRadiusM, r75m, r80m,
        })
      } else if (existing.to[0] !== ac.lat || existing.to[1] !== ac.lon) {
        const t      = Math.min((now - existing.start) / POLL_MS, 1)
        const curLat = lerp(existing.from[0], existing.to[0], t)
        const curLon = lerp(existing.from[1], existing.to[1], t)
        posMap.set(ac.icao_hex, {
          from:  [curLat, curLon],
          to:    [ac.lat, ac.lon],
          start: now,
          hasAlt, maxRadiusM, r75m, r80m,
        })
      } else {
        existing.hasAlt     = hasAlt
        existing.maxRadiusM = maxRadiusM
        existing.r75m       = r75m
        existing.r80m       = r80m
      }
    }
  }, [aircrafts])

  // RAF loop — lerps positions, computes per-feature ripple radii via setData,
  // and animates colour / opacity / width via setPaintProperty (uniform across features).
  useEffect(() => {
    if (!mapRef) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map
    startRef.current = -1

    function tick(ts: number) {
      if (startRef.current < 0) startRef.current = ts
      const elapsed = (ts - startRef.current) / 1000
      const zoom    = map.getZoom()
      const now     = performance.now()

      // Build enriched GeoJSON: position lerp + per-aircraft ripple radii in pixels.
      const source = map.getSource('noise-rings') as maplibregl.GeoJSONSource | undefined
      if (source) {
        const features: Feature<Point>[] = []

        for (const state of posMapRef.current.values()) {
          if (!state.hasAlt || state.maxRadiusM <= 0) continue

          const t   = Math.min((now - state.start) / POLL_MS, 1)
          const lat = lerp(state.from[0], state.to[0], t)
          const lon = lerp(state.from[1], state.to[1], t)

          const maxPx = metersToPixels(state.maxRadiusM, zoom)
          const props: Record<string, number> = {
            boundary_r_px: maxPx,
            r75_px: metersToPixels(state.r75m, zoom),
            r80_px: metersToPixels(state.r80m, zoom),
          }

          for (let i = 0; i < NUM_RIPPLES; i++) {
            const phase    = ((elapsed + i * PERIOD_S / NUM_RIPPLES) % PERIOD_S) / PERIOD_S
            props[`r_px_${i}`] = phase * maxPx
          }

          features.push({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [lon, lat] },
            properties: props,
          })
        }

        source.setData({ type: 'FeatureCollection', features })
      }

      // Uniform paint properties — same phase timing for all aircraft.
      RIPPLE_IDS.forEach((id, i) => {
        if (!map.getLayer(id)) return
        const phase = ((elapsed + i * PERIOD_S / NUM_RIPPLES) % PERIOD_S) / PERIOD_S
        map.setPaintProperty(id, 'circle-stroke-opacity', Math.sin(phase * Math.PI) * 0.9)
        map.setPaintProperty(id, 'circle-stroke-width',   4 - phase * 2.5)
        map.setPaintProperty(id, 'circle-stroke-color',   phaseToColor(phase))
        // circle-radius is data-driven via ['get', `r_px_${i}`] — do NOT set here.
      })

      if (map.getLayer('noise-boundary')) {
        const pulse = 0.25 + 0.12 * Math.sin(elapsed * 1.4)
        map.setPaintProperty('noise-boundary', 'circle-stroke-opacity', pulse)
        // circle-radius is data-driven via ['get', 'boundary_r_px'] — do NOT set here.
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [mapRef])

  const hasVisible = aircrafts.some(a => a.altitude && a.altitude > 0)

  return (
    <>
      <Source id="noise-rings" type="geojson" data={EMPTY_GEO}>
        {/* Static dB isoline contours — from outer to inner so smaller fills on top */}
        <Layer id="noise-boundary"    type="circle" paint={BOUNDARY_PAINT}    />
        <Layer id="noise-75-contour"  type="circle" paint={CONTOUR_75_PAINT}  />
        <Layer id="noise-80-contour"  type="circle" paint={CONTOUR_80_PAINT}  />
        {/* Animated ripple rings on top */}
        {RIPPLE_IDS.map((id, i) => (
          <Layer key={id} id={id} type="circle" paint={makeRipplePaint(i)} />
        ))}
      </Source>
      {hasVisible && createPortal(<NoiseLegend />, document.body)}
    </>
  )
}
