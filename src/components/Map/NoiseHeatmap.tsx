import type * as maplibregl from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import { Layer, Source, useMap } from 'react-map-gl/maplibre'
import {
  EMPTY_GEO,
  MAX_DOT_ALT_FT,
  PAINT_BUILDINGS,
  PAINT_SECTORS,
  RING_FILL_PAINT,
  RING_LINE_PAINT,
  RINGS_UPDATE_MS,
  TRACK_PAINT_BUILDINGS,
  TRACK_PAINT_SECTORS,
  UPDATE_MS,
} from '../../constants/NoiseHeatmap'
import type { Aircraft } from '../../interfaces/aircraft'
import { useBlocksQuery } from '../../queries/useBlocksQuery'
import { useBuildingsQuery } from '../../queries/useBuildingsQuery'
import { positionsSignature, withAnimatedPositions } from '../../utils/animatedPositions'
import type { SpatialIndex } from '../../utils/exposureUtils'
import {
  buildBuildingIndex,
  buildBlockIndex,
  computeNoisyBlocks,
  computeTrackNoisyBlocks,
  noisyBlocksToGeoJson,
} from '../../utils/exposureUtils'
import { noiseRingsGeoJson } from '../../utils/noiseRings'

interface Props {
  aircrafts: Aircraft[]
  trackPath: [number, number][]
  trackedAircraft: Aircraft | null
}

export function NoiseHeatmap({ aircrafts, trackPath, trackedAircraft }: Props) {
  const { current: mapRef } = useMap()
  // Prefer buildings.json (GeoSampa, ~300k points). Falls back to blocks.json
  // (sector centroids) when buildings.json hasn't been generated yet.
  const { data: buildings, error: buildingsError } = useBuildingsQuery()
  const { data: blocks } = useBlocksQuery()
  const idxRef = useRef<SpatialIndex | null>(null)
  const idxDirtyRef = useRef(false) // force dot redraw when idx first builds
  const aircraftsRef = useRef<Aircraft[]>(aircrafts)
  // Track which paint to use: 40 m circles for dense buildings, 134 m for sparse sectors
  const [dotPaint, setDotPaint] = useState(PAINT_SECTORS)
  const [trackPaint, setTrackPaint] = useState(TRACK_PAINT_SECTORS)
  // Track heatmap GeoJSON — recomputed on track changes (not RAF loop)
  const [trackGeoJson, setTrackGeoJson] = useState<FeatureCollection>(EMPTY_GEO)
  // Signal for index readiness (ref mutation alone doesn't trigger effects)
  const [idxReady, setIdxReady] = useState(false)

  useEffect(() => {
    aircraftsRef.current = aircrafts
  }, [aircrafts])

  useEffect(() => {
    if (idxRef.current) return
    if (buildings) {
      idxRef.current = buildBuildingIndex(buildings)
      idxDirtyRef.current = true
      setIdxReady(true)
      setDotPaint(PAINT_BUILDINGS)
      setTrackPaint(TRACK_PAINT_BUILDINGS)
    } else if (buildingsError && blocks) {
      // buildings.json not generated yet — fall back to sector centroids
      idxRef.current = buildBlockIndex(blocks)
      idxDirtyRef.current = true
      setIdxReady(true)
      // keep PAINT_SECTORS / TRACK_PAINT_SECTORS (defaults)
    }
  }, [buildings, buildingsError, blocks])

  // Recompute track heatmap whenever the path, altitude or index changes.
  useEffect(() => {
    if (!idxReady || trackPath.length < 2 || !trackedAircraft) {
      setTrackGeoJson(EMPTY_GEO)
      return
    }
    const blocks = computeTrackNoisyBlocks(trackPath, trackedAircraft.altitude, idxRef.current!)
    setTrackGeoJson(noisyBlocksToGeoJson(blocks))
  }, [trackPath, trackedAircraft, idxReady])

  // RAF loop — reads animated positions, writes directly to the native sources.
  useEffect(() => {
    if (!mapRef) return
    const map = (mapRef as any).getMap() as maplibregl.Map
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
        const cappedAcs = animated.map((ac) =>
          ac.altitude && ac.altitude > MAX_DOT_ALT_FT ? { ...ac, altitude: MAX_DOT_ALT_FT } : ac,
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
      {/* Track heatmap — cumulative exposure along the flight path (below live heatmap) */}
      <Source id="track-heatmap" type="geojson" data={trackGeoJson}>
        <Layer id="track-heatmap-layer" type="circle" paint={trackPaint} />
      </Source>
      <Source id="noise-rings" type="geojson" data={EMPTY_GEO}>
        <Layer id="noise-rings-fill" type="fill" paint={RING_FILL_PAINT} />
        <Layer id="noise-rings-line" type="line" paint={RING_LINE_PAINT} />
      </Source>
      <Source id="noise-heatmap" type="geojson" data={EMPTY_GEO}>
        <Layer id="noise-heatmap-layer" type="circle" paint={dotPaint} />
      </Source>
    </>
  )
}
