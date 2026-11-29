import type { LayerProps } from 'react-map-gl/maplibre'

const STADIA_KEY = import.meta.env.VITE_STADIA_KEY ?? ''
export const MAP_STYLE = `https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json?api_key=${STADIA_KEY}`

export const trackDark: LayerProps = {
  id: 'track-dark',
  type: 'line',
  paint: { 'line-color': '#000', 'line-width': 8, 'line-opacity': 0.55 },
}
export const trackLine: LayerProps = {
  id: 'track-line',
  type: 'line',
  paint: { 'line-color': '#39ff14', 'line-width': 4, 'line-opacity': 1 },
}
export const helipadLineL: LayerProps = {
  id: 'helipad-line',
  type: 'line',
  paint: { 'line-color': '#fbbf24', 'line-width': 2, 'line-dasharray': [6, 3] },
}
