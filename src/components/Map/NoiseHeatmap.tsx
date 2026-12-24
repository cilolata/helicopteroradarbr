import { useEffect, useRef } from 'react'
import type { FeatureCollection } from 'geojson'
import { useMap, Source, Layer } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import type { Aircraft } from '../../interfaces/aircraft'
import { useBlocksQuery } from '../../queries/useBlocksQuery'
import {
  buildBlockIndex,
  computeNoisyBlocks,
  noisyBlocksToGeoJson,
  SECTOR_R,
} from '../../utils/exposureUtils'
import type { BlockIndex } from '../../utils/exposureUtils'
import { metersToPixels } from '../../utils/noiseUtils'
import { withAnimatedPositions, positionsSignature } from '../../utils/animatedPositions'

// Stable empty seed — react-map-gl only calls setData when this reference
// changes, so the RAF loop has exclusive write control after Source mount.
const EMPTY_GEO: FeatureCollection = { type: 'FeatureCollection', features: [] }

// Recompute cadence. Sectors are SECTOR_R=134 m wide, so sub-200 ms updates
// produce no visible difference — this just caps computeNoisyBlocks work.
const UPDATE_MS = 200

// Circle radius scales geographically: each sector stays SECTOR_R metres wide
// at any zoom level (exponential base 2 matches MapLibre's tile-doubling scale).
const CIRCLE_RADIUS = [
  'interpolate', ['exponential', 2], ['zoom'],
  10, metersToPixels(SECTOR_R, 10),
  16, metersToPixels(SECTOR_R, 16),
] as unknown as number

const PAINT = {
  'circle-radius': CIRCLE_RADIUS,
  'circle-blur': 0.6,
  'circle-color': [
    'interpolate', ['linear'], ['get', 'db'],
    65, '#FFEB3B',   // ≥60 dB band
    75, '#FF9800',   // ≥70 dB band
    85, '#FF3D00',   // ≥80 dB band
  ] as unknown as string,
  'circle-opacity': [
    'interpolate', ['linear'], ['get', 'db'],
    65, 0.35,
    75, 0.55,
    85, 0.75,
  ] as unknown as number,
}

/**
 * Renders noise-exposed census sectors in sync with the AircraftMarker lerp.
 *
 * Positions come from the animated-position registry (written per frame by
 * AircraftMarker), not from the raw poll data — so the noise wave travels
 * with the helicopter icon instead of jumping ahead to the next server
 * position. A RAF loop throttled to UPDATE_MS composes:
 *
 *   withAnimatedPositions → positionsSignature (skip if idle)
 *     → computeNoisyBlocks → noisyBlocksToGeoJson → source.setData
 *
 * writing directly to the native MapLibre source. Zero React renders per frame.
 */
export function NoiseHeatmap({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: mapRef } = useMap()
  const { data: blocks } = useBlocksQuery()
  const idxRef = useRef<BlockIndex | null>(null)
  const aircraftsRef = useRef<Aircraft[]>(aircrafts)

  useEffect(() => {
    aircraftsRef.current = aircrafts
  }, [aircrafts])

  useEffect(() => {
    if (blocks && !idxRef.current) idxRef.current = buildBlockIndex(blocks)
  }, [blocks])

  // RAF loop — reads animated positions, writes directly to the native source.
  useEffect(() => {
    if (!mapRef) return
    const map = (mapRef as any).getMap() as maplibregl.Map // eslint-disable-line @typescript-eslint/no-explicit-any
    let last = 0
    let lastSig: string | null = null
    let raf = 0

    function tick(now: number) {
      raf = requestAnimationFrame(tick)
      if (now - last < UPDATE_MS) return
      last = now

      const source = map.getSource('noise-heatmap') as maplibregl.GeoJSONSource | undefined
      if (!source) return

      const acs = aircraftsRef.current
      if (!idxRef.current || acs.length === 0) {
        if (lastSig !== '') {
          source.setData(EMPTY_GEO)
          lastSig = ''
        }
        return
      }

      // On-screen positions: same values the marker lerp wrote this frame.
      const animated = withAnimatedPositions(acs)
      const sig = positionsSignature(animated)
      if (sig === lastSig) return
      lastSig = sig

      source.setData(noisyBlocksToGeoJson(computeNoisyBlocks(animated, idxRef.current)))
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mapRef])

  return (
    <Source id="noise-heatmap" type="geojson" data={EMPTY_GEO}>
      <Layer id="noise-heatmap-layer" type="circle" paint={PAINT} />
    </Source>
  )
}
