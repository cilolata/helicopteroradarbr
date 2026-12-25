import { useCallback, useMemo, useState } from 'react'
import MapGL, { Layer, NavigationControl, Source } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { setWorkerUrl } from 'maplibre-gl'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error – ?worker&url bundles the worker and returns its asset URL
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// Must run before any map instance is created.
// Vite won't rewrite the internal worker URL inside the maplibre chunk,
// so we override it explicitly with the bundled asset URL.
setWorkerUrl(maplibreWorkerUrl)

import {
  helipadLineL,
  MAP_STYLE,
  routeLabel,
  routeObrig,
  routeObrigCasing,
  routeRecom,
  routeRecomCasing,
} from '../../constants/Map'
import type { Aircraft } from '../../interfaces/aircraft'
import type { Helipad } from '../../interfaces/helipad'
import { useDeceaRoutes } from '../../queries/useDeceaRoutes'
import { helipadLineKey, removeLinesTouching, toggleLineKey } from '../../utils/helipadUtils'
import { AircraftMarker } from './AircraftMarker'
import { HelipadMarker } from './HelipadMarker'
import { MapBehaviors } from './MapBehaviors'
import { NoiseHeatmap } from './NoiseHeatmap'
import { TrackLayer } from './TrackLayer'

interface Props {
  aircrafts: Aircraft[]
  helipads: Helipad[]
  visibleHelipadIndices: Set<number>
  trackedIcao: string | null
  trackPath: [number, number][]
  onSelect: (icao: string) => void
  onDeselect: () => void
  onToggleHelipad: (idx: number) => void
}

export function Map({
  aircrafts,
  helipads,
  visibleHelipadIndices,
  trackedIcao,
  trackPath,
  onSelect,
  onDeselect,
  onToggleHelipad,
}: Props) {
  const [helipadLineKeys, setHelipadLineKeys] = useState<Set<string>>(new Set())
  const { data: routesGeoJson } = useDeceaRoutes()

  const handleDeselect = useCallback(() => {
    onDeselect()
    setHelipadLineKeys(new Set())
  }, [onDeselect])

  // Cleans up line keys for a helipad being hidden, then toggles its visibility.
  // Replaces the old useEffect-based sync that derived state from state.
  const handleToggleHelipad = useCallback(
    (idx: number) => {
      if (visibleHelipadIndices.has(idx)) {
        const hp = helipads[idx]
        if (hp) setHelipadLineKeys((prev) => removeLinesTouching(prev, hp.lat, hp.lon))
      }
      onToggleHelipad(idx)
    },
    [helipads, onToggleHelipad, visibleHelipadIndices],
  )

  const toggleLine = useCallback((line: [[number, number], [number, number]]) => {
    const k = helipadLineKey(line[0][0], line[0][1], line[1][0], line[1][1])
    setHelipadLineKeys((prev) => toggleLineKey(prev, k))
  }, [])

  const helipadLinesJson = useMemo(() => {
    if (helipadLineKeys.size === 0) return null
    const features = Array.from(helipadLineKeys).map((k) => {
      const [lat1, lon1, lat2, lon2] = k.split(',').map(Number)
      return {
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [lon1, lat1],
            [lon2, lat2],
          ],
        },
        properties: {},
      }
    })
    return { type: 'FeatureCollection' as const, features }
  }, [helipadLineKeys])

  return (
    <MapGL
      initialViewState={{ longitude: -46.6333, latitude: -23.5505, zoom: 10 }}
      mapStyle={MAP_STYLE}
      style={{ width: '100%', height: '100%' }}
    >
      <NavigationControl position="bottom-right" />
      <MapBehaviors aircrafts={aircrafts} trackedIcao={trackedIcao} onDeselect={handleDeselect} />
      <NoiseHeatmap aircrafts={aircrafts} />
      <TrackLayer trackPath={trackPath} trackedIcao={trackedIcao} />

      {routesGeoJson && (
        <Source id="decea-routes" type="geojson" data={routesGeoJson}>
          <Layer {...routeRecomCasing} />
          <Layer {...routeObrigCasing} />
          <Layer {...routeRecom} />
          <Layer {...routeObrig} />
          <Layer {...routeLabel} />
        </Source>
      )}

      {helipadLinesJson && (
        <Source id="helipad-lines" type="geojson" data={helipadLinesJson}>
          <Layer {...helipadLineL} />
        </Source>
      )}

      {helipads.map((hp, i) =>
        visibleHelipadIndices.has(i) ? (
          <HelipadMarker
            key={i}
            hp={hp}
            allHelipads={helipads}
            onHide={() => handleToggleHelipad(i)}
            onToggleLine={toggleLine}
            activeLineKeys={helipadLineKeys}
          />
        ) : null,
      )}

      {aircrafts.map((ac) => (
        <AircraftMarker
          key={ac.icao_hex}
          ac={ac}
          tracked={trackedIcao === ac.icao_hex}
          onSelect={() => onSelect(ac.icao_hex)}
        />
      ))}
    </MapGL>
  )
}
