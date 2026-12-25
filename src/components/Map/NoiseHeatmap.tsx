import type * as maplibregl from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import { Layer, Source, useMap } from 'react-map-gl/maplibre'
import {
  EMPTY_GEO,
  MAX_DOT_ALT_FT,
  PAINT,
  RING_FILL_PAINT,
  RING_LINE_PAINT,
  RINGS_UPDATE_MS,
  UPDATE_MS,
} from '../../constants/NoiseHeatmap'
import type { Aircraft } from '../../interfaces/aircraft'
import { useBlocksQuery } from '../../queries/useBlocksQuery'
import { positionsSignature, withAnimatedPositions } from '../../utils/animatedPositions'
import type { BlockIndex } from '../../utils/exposureUtils'
import { buildBlockIndex, computeNoisyBlocks, noisyBlocksToGeoJson } from '../../utils/exposureUtils'
import { noiseRingsGeoJson } from '../../utils/noiseRings'

export function NoiseHeatmap({ aircrafts }: { aircrafts: Aircraft[] }) {
  const { current: mapRef } = useMap()
  const { data: blocks } = useBlocksQuery()
  const idxRef = useRef<BlockIndex | null>(null)
  const idxDirtyRef = useRef(false) // force dot redraw when idx first builds
  const aircraftsRef = useRef<Aircraft[]>(aircrafts)

  useEffect(() => {
    aircraftsRef.current = aircrafts
  }, [aircrafts])

  useEffect(() => {
    if (blocks && !idxRef.current) {
      idxRef.current = buildBlockIndex(blocks)
      idxDirtyRef.current = true
    }
  }, [blocks])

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
