import React, { useEffect, useMemo, useRef, useState } from 'react'
import MapGL, { Source, Layer, NavigationControl, useMap } from 'react-map-gl/maplibre'
import type { LayerProps } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import { setWorkerUrl } from 'maplibre-gl'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – ?worker&url bundles the worker and returns its asset URL
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// Must run before any map instance is created.
// Vite won't rewrite the internal worker URL inside the maplibre chunk,
// so we override it explicitly with the bundled asset URL.
setWorkerUrl(maplibreWorkerUrl)
import { Aircraft } from '../../types/aircraft'
import { Helipad } from '../../types/helipad'
import { AircraftMarker } from './AircraftMarker'
import { HelipadMarker } from './HelipadMarker'
import { MapAutoFit, MapTracker } from './MapControls'
const STADIA_KEY = import.meta.env.VITE_STADIA_KEY ?? ''
const MAP_STYLE  = `https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json?api_key=${STADIA_KEY}`

const trackDark:    LayerProps = { id: 'track-dark',    type: 'line', paint: { 'line-color': '#000',    'line-width': 8, 'line-opacity': 0.55 } }
const trackLine:    LayerProps = { id: 'track-line',    type: 'line', paint: { 'line-color': '#39ff14', 'line-width': 4, 'line-opacity': 1   } }
const helipadLineL: LayerProps = { id: 'helipad-line', type: 'line', paint: { 'line-color': '#fbbf24', 'line-width': 2, 'line-dasharray': [6, 3] } }

function CanvasClickDeselect({ onDeselect }: { onDeselect: () => void }) {
  const { current: map } = useMap()
  const ref = useRef(onDeselect)
  ref.current = onDeselect
  useEffect(() => {
    if (!map) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeMap = (map as any).getMap()
    const handler = () => ref.current()
    nativeMap.on('click', handler)
    return () => nativeMap.off('click', handler)
  }, [map])
  return null
}

function toLineGeoJson(path: [number, number][]) {
  return {
    type: 'Feature' as const,
    geometry: { type: 'LineString' as const, coordinates: path.map(([lat, lon]) => [lon, lat]) },
    properties: {},
  }
}

interface Props {
  aircrafts:             Aircraft[]
  helipads:              Helipad[]
  visibleHelipadIndices: Set<number>
  trackedIcao:           string | null
  trackPath:             [number, number][]
  onSelect:              (icao: string) => void
  onDeselect:            () => void
  onToggleHelipad:       (idx: number) => void
}

export function Map({
  aircrafts, helipads, visibleHelipadIndices,
  trackedIcao, trackPath,
  onSelect, onDeselect, onToggleHelipad,
}: Props) {
  type Line = [[number,number],[number,number]]
  const [helipadLine, setHelipadLine] = useState<Line | null>(null)

  const trackGeoJson    = useMemo(() => trackPath.length > 1 ? toLineGeoJson(trackPath) : null, [trackPath])
  const helipadLineJson = useMemo(() => helipadLine ? toLineGeoJson(helipadLine) : null, [helipadLine])

  return (
    <MapGL
      initialViewState={{ longitude: -46.6333, latitude: -23.5505, zoom: 10 }}
      mapStyle={MAP_STYLE}
      style={{ width: '100%', height: '100%' }}
    >
      <NavigationControl position="bottom-right" />
      <CanvasClickDeselect onDeselect={() => { onDeselect(); setHelipadLine(null) }} />
      <MapAutoFit aircrafts={aircrafts} />
      <MapTracker aircrafts={aircrafts} trackedIcao={trackedIcao} />

      {/* Track path */}
      {trackGeoJson && (
        <Source id="track" type="geojson" data={trackGeoJson}>
          <Layer {...trackDark} />
          <Layer {...trackLine} />
        </Source>
      )}

      {/* Helipad–helipad line */}
      {helipadLineJson && (
        <Source id="helipad-line" type="geojson" data={helipadLineJson}>
          <Layer {...helipadLineL} />
        </Source>
      )}

      {/* Helipads */}
      {helipads.map((hp, i) =>
        visibleHelipadIndices.has(i)
          ? <HelipadMarker
              key={i}
              hp={hp}
              allHelipads={helipads}
              onHide={() => onToggleHelipad(i)}
              onShowLine={setHelipadLine}
              activeLine={helipadLine}
            />
          : null
      )}

      {/* Aircraft */}
      {aircrafts.map(ac => (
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
