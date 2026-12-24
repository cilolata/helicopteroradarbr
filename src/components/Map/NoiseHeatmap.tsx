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
import { noiseRingsGeoJson } from '../../utils/noiseRings'
import { withAnimatedPositions, positionsSignature } from '../../utils/animatedPositions'

// Stable empty seed — react-map-gl only calls setData when this reference
// changes, so the RAF loop has exclusive write control after Source mount.
const EMPTY_GEO: FeatureCollection = { type: 'FeatureCollection', features: [] }

// Recompute cadence for sector dots. Sectors are SECTOR_R=134 m wide, so
// sub-200 ms updates produce no visible difference — this just caps
// computeNoisyBlocks work.
const UPDATE_MS = 200

// Altitude cap for dot rendering: above this, 60 dB doesn't reach the ground
// (SP terrain ≈ 760 m MSL → ~8 500 ft baro ≈ 7 740 ft AGL).
// Capping keeps the cotton visible for any real-world SP helicopter altitude
// without affecting the isoline rings (which use the true altitude).
const MAX_DOT_ALT_FT = 8_500

// Ring cadence (~15 fps). Rings are a handful of 64-vertex polygons, so the
// setData cost is tiny — a faster cadence keeps them glued to the marker lerp.
const RINGS_UPDATE_MS = 66

// Circle radius scales geographically: each sector stays SECTOR_R metres wide
// at any zoom level. MapLibre's interpolate does NOT extrapolate past the
// outermost stops, so they must span the full zoom range (0–22) — exponential
// base 2 then gives the exact geographic scale at every zoom in between.
const CIRCLE_RADIUS = [
  'interpolate', ['exponential', 2], ['zoom'],
  0, metersToPixels(SECTOR_R, 0),
  22, metersToPixels(SECTOR_R, 22),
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
  // Subtle: the isoline rings now communicate extent; dots only add texture
  // where people actually live.
  'circle-opacity': [
    'interpolate', ['linear'], ['get', 'db'],
    65, 0.25,
    75, 0.40,
    85, 0.55,
  ] as unknown as number,
}

// Isoline ring paint — same band palette as the sector dots.
const RING_COLOR = [
  'match', ['get', 'band'],
  80, '#FF3D00',
  70, '#FF9800',
  '#FFEB3B',   // 60 dB (default)
] as unknown as string

const RING_FILL_PAINT = {
  'fill-color': RING_COLOR,
  'fill-opacity': [
    'match', ['get', 'band'],
    80, 0.18,
    70, 0.14,
    0.10,
  ] as unknown as number,
}

const RING_LINE_PAINT = {
  'line-color': RING_COLOR,
  'line-width': 1.5,
  'line-opacity': 0.8,
}

/**
 * Renders the noise footprint in sync with the AircraftMarker lerp, as two
 * layers:
 *
 *   1. Isoline rings ('noise-rings') — exact geographic R60/R70/R80 polygons
 *      centred on each aircraft (noiseRingsGeoJson). Primary layer: shows the
 *      true noise extent everywhere, including parks/rivers with no census
 *      sector. Updated every RINGS_UPDATE_MS.
 *   2. Sector dots ('noise-heatmap') — census-sector centroids whose centroid
 *      falls inside the 60 dB isoline (computeNoisyBlocks). Secondary layer:
 *      adds "where people live" texture. Updated every UPDATE_MS.
 *
 * Positions come from the animated-position registry (written per frame by
 * AircraftMarker), not from the raw poll data — so both layers travel with
 * the helicopter icon instead of jumping ahead to the next server position.
 * A single RAF loop with per-layer throttles and per-layer signatures (one
 * layer skipping must never block the other) writes directly to the native
 * MapLibre sources. Zero React renders per frame.
 */
export function NoiseHeatmap({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: mapRef } = useMap()
  const { data: blocks } = useBlocksQuery()
  const idxRef        = useRef<BlockIndex | null>(null)
  const idxDirtyRef   = useRef(false)           // force dot redraw when idx first builds
  const aircraftsRef  = useRef<Aircraft[]>(aircrafts)

  useEffect(() => {
    aircraftsRef.current = aircrafts
  }, [aircrafts])

  useEffect(() => {
    if (blocks && !idxRef.current) {
      idxRef.current  = buildBlockIndex(blocks)
      idxDirtyRef.current = true
    }
  }, [blocks])

  // RAF loop — reads animated positions, writes directly to the native sources.
  useEffect(() => {
    if (!mapRef) return
    const map = (mapRef as any).getMap() as maplibregl.Map // eslint-disable-line @typescript-eslint/no-explicit-any
    let lastRings = 0
    let lastDots = 0
    let ringsSig: string | null = null
    let dotsSig: string | null = null
    let raf = 0

    function tick(now: number) {
      raf = requestAnimationFrame(tick)
      const ringsDue = now - lastRings >= RINGS_UPDATE_MS
      const dotsDue = now - lastDots >= UPDATE_MS
      if (!ringsDue && !dotsDue) return
      if (ringsDue) lastRings = now
      if (dotsDue) lastDots = now

      const ringsSource = map.getSource('noise-rings') as maplibregl.GeoJSONSource | undefined
      const dotsSource = map.getSource('noise-heatmap') as maplibregl.GeoJSONSource | undefined

      const acs = aircraftsRef.current
      if (acs.length === 0) {
        if (ringsSource && ringsSig !== '') {
          ringsSource.setData(EMPTY_GEO)
          ringsSig = ''
        }
        if (dotsSource && dotsSig !== '') {
          dotsSource.setData(EMPTY_GEO)
          dotsSig = ''
        }
        return
      }

      // On-screen positions: same values the marker lerp wrote this frame.
      const animated = withAnimatedPositions(acs)
      const sig = positionsSignature(animated)

      if (ringsDue && ringsSource && sig !== ringsSig) {
        ringsSource.setData(noiseRingsGeoJson(animated))
        ringsSig = sig
      }
      if (dotsDue && dotsSource && idxRef.current && (sig !== dotsSig || idxDirtyRef.current)) {
        // Cap altitude so the 60 dB isoline always reaches the ground for
        // normal SP helicopter operations (above ~FL90 it wouldn't).
        const cappedAcs = animated.map(ac =>
          ac.altitude && ac.altitude > MAX_DOT_ALT_FT
            ? { ...ac, altitude: MAX_DOT_ALT_FT }
            : ac
        )
        dotsSource.setData(noisyBlocksToGeoJson(computeNoisyBlocks(cappedAcs, idxRef.current)))
        dotsSig = sig
        idxDirtyRef.current = false
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mapRef])

  return (
    <>
      <Source id="noise-rings" type="geojson" data={EMPTY_GEO}>
        <Layer id="noise-rings-fill" type="fill" paint={RING_FILL_PAINT} />
        <Layer id="noise-rings-line" type="line" paint={RING_LINE_PAINT} />
      </Source>
      <Source id="noise-heatmap" type="geojson" data={EMPTY_GEO}>
        <Layer id="noise-heatmap-layer" type="circle" paint={PAINT} />
      </Source>
    </>
  )
}
