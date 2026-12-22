import { useEffect, useRef } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { Aircraft } from '../../interfaces/aircraft'
import { useNoiseUiStore } from '../../stores/noiseUiStore'

// Noise footprint for São Paulo (lat ≈ -23.55°): 70 dB isoline at ~630m radius.
// Pixel radius = meters * 2^zoom * 256 / (2π * 6378137 * cos(-23.55°))
//              = meters * 2^zoom * 256 / 36,756,000
// At zoom 10: 630m ≈ 4.5 px   zoom 14: ≈ 72 px   zoom 16: ≈ 288 px
function radiusExpr(meters: number): unknown[] {
  const k = meters * 256 / 36756000
  return ['interpolate', ['exponential', 2], ['zoom'], 10, k * 1024, 11, k * 2048]
}

const SOURCE = 'noise-rings'
// Three rings ordered inner→outer; wave animates outward
const RINGS = [
  { id: 'noise-inner', meters: 210, peak: 0.80 },
  { id: 'noise-mid',   meters: 410, peak: 0.65 },
  { id: 'noise-outer', meters: 630, peak: 0.45 },
]

function buildGeoJson(aircrafts: Aircraft[]) {
  return {
    type: 'FeatureCollection' as const,
    features: aircrafts
      .filter(ac => !!ac.altitude && ac.altitude > 0)
      .map(ac => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [ac.lon, ac.lat] },
        properties: {},
      })),
  }
}

export function NoiseLayer({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: mapRef } = useMap()
  const showNoise  = useNoiseUiStore(s => s.showNoise)
  const readyRef   = useRef(false)
  const rafRef     = useRef<number>()
  const phaseRef   = useRef(0)

  // Add source + circle layers once style is ready; remove on unmount
  useEffect(() => {
    if (!mapRef) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map

    function addLayers() {
      if (readyRef.current) return
      readyRef.current = true

      map.addSource(SOURCE, { type: 'geojson', data: buildGeoJson([]) })

      RINGS.forEach(({ id, meters }) => {
        map.addLayer({
          id,
          type: 'circle',
          source: SOURCE,
          paint: {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            'circle-radius': radiusExpr(meters) as any,
            'circle-color': 'transparent',
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#D20A2E',
            'circle-stroke-opacity': 0,
          },
        })
      })
    }

    if (map.isStyleLoaded()) {
      addLayers()
    } else {
      map.once('styledata', addLayers)
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (!readyRef.current) return
      readyRef.current = false
      RINGS.forEach(({ id }) => { try { map.removeLayer(id) } catch { /* already gone */ } })
      try { map.removeSource(SOURCE) } catch { /* already gone */ }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef])

  // Keep GeoJSON data in sync with live aircraft positions
  useEffect(() => {
    if (!mapRef || !readyRef.current) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map
    const src = map.getSource(SOURCE) as maplibregl.GeoJSONSource
    src?.setData(buildGeoJson(aircrafts))
  }, [aircrafts, mapRef])

  // Pulse animation — outward expanding wave (inner leads, outer follows)
  useEffect(() => {
    if (!mapRef) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const map = (mapRef as any).getMap() as maplibregl.Map

    if (!showNoise) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (readyRef.current) {
        RINGS.forEach(({ id }) => {
          if (map.getLayer(id)) map.setPaintProperty(id, 'circle-stroke-opacity', 0)
        })
      }
      return
    }

    function tick() {
      phaseRef.current += 0.02
      const p = phaseRef.current
      if (readyRef.current) {
        RINGS.forEach(({ id, peak }, i) => {
          // Each ring delayed by π/3 so wave appears to travel outward
          const v = Math.max(0, Math.sin(p - i * Math.PI / 3))
          if (map.getLayer(id)) {
            map.setPaintProperty(id, 'circle-stroke-opacity', v * peak)
          }
        })
      }
      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [showNoise, mapRef])

  return null
}
