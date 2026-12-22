import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import { Aircraft } from '../../interfaces/aircraft'
import { useTrackingStore } from '../../stores/trackingStore'
import { metersToPixels, radiusExpr, phaseToColor } from '../../utils/noiseUtils'
import { NoiseLegend } from './NoiseLegend'

const MAX_RADIUS_M = 630  // 70 dB isoline: ~630 m horizontal from helicopter
const NUM_RIPPLES  = 4
const PERIOD_S     = 2.8  // seconds for one ripple to cross the full zone

const RIPPLE_IDS = Array.from({ length: NUM_RIPPLES }, (_, i) => `noise-ripple-${i}`)

const RIPPLE_PAINT = {
  'circle-radius': 0,
  'circle-color': 'transparent' as const,
  'circle-stroke-width': 4,
  'circle-stroke-color': '#FF1744',
  'circle-stroke-opacity': 0,
}

const BOUNDARY_PAINT = {
  'circle-radius': radiusExpr(MAX_RADIUS_M) as unknown as number,
  'circle-color': 'rgba(255,235,59,0.05)' as const,
  'circle-stroke-width': 1.5,
  'circle-stroke-color': '#FFEB3B',
  'circle-stroke-opacity': 0.35,
}

export function NoiseLayer({ aircrafts }: { aircrafts: Aircraft[] }) {
  const trackedIcao = useTrackingStore(s => s.trackedIcao)
  const { current: mapRef } = useMap()
  const rafRef   = useRef<number>()
  // Sentinel -1 means "not yet started"; 0 would be falsy and misleading.
  const startRef = useRef<number>(-1)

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
    startRef.current = -1

    function tick(ts: number) {
      if (startRef.current < 0) startRef.current = ts
      const elapsed = (ts - startRef.current) / 1000

      const zoom  = map.getZoom()
      const maxPx = metersToPixels(MAX_RADIUS_M, zoom)

      RIPPLE_IDS.forEach((id, i) => {
        if (!map.getLayer(id)) return
        const phase = ((elapsed + i * PERIOD_S / NUM_RIPPLES) % PERIOD_S) / PERIOD_S

        map.setPaintProperty(id, 'circle-radius',         phase * maxPx)
        map.setPaintProperty(id, 'circle-stroke-opacity', Math.sin(phase * Math.PI) * 0.9)
        map.setPaintProperty(id, 'circle-stroke-width',   4 - phase * 2.5)
        map.setPaintProperty(id, 'circle-stroke-color',   phaseToColor(phase))
      })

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
    <>
      <Source id="noise-rings" type="geojson" data={geoJson}>
        <Layer id="noise-boundary" type="circle" paint={BOUNDARY_PAINT} />
        {RIPPLE_IDS.map(id => (
          <Layer key={id} id={id} type="circle" paint={RIPPLE_PAINT} />
        ))}
      </Source>
      {createPortal(<NoiseLegend />, document.body)}
    </>
  )
}
