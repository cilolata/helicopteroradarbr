import type { LayerProps } from 'react-map-gl/maplibre'

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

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

export const noiseFill: LayerProps = {
  id: 'noise-fill',
  type: 'fill',
  paint: {
    'fill-color': ['get', 'color'],
    'fill-opacity': 0.18,
  },
}

// DECEA helicopter route layers
export const routeObrig: LayerProps = {
  id: 'decea-obrig',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Obrig'],
  paint: { 'line-color': '#b91c1c', 'line-width': 2.5, 'line-opacity': 0.95 },
}
export const routeRecom: LayerProps = {
  id: 'decea-recom',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Recom'],
  paint: { 'line-color': '#1d4ed8', 'line-width': 1.8, 'line-opacity': 0.9, 'line-dasharray': [5, 2] },
}
export const routeLabel: LayerProps = {
  id: 'decea-label',
  type: 'symbol',
  layout: {
    'text-field': ['get', 'nome'],
    'symbol-placement': 'line',
    'text-size': 10,
    'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
    'text-max-angle': 30,
  },
  paint: {
    'text-color': '#1e293b',
    'text-halo-color': '#ffffff',
    'text-halo-width': 1.5,
  },
}
