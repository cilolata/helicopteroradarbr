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
  paint: { 'line-color': '#62FF00', 'line-width': 4, 'line-opacity': 1 },
}
export const helipadLineL: LayerProps = {
  id: 'helipad-line',
  type: 'line',
  paint: { 'line-color': '#92d9e5', 'line-width': 2, 'line-dasharray': [6, 3] },
}

// DECEA helicopter route layers — casing (white halo) renders first, color line on top
export const routeObrigCasing: LayerProps = {
  id: 'decea-obrig-casing',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Obrig'],
  paint: { 'line-color': '#ffffff', 'line-width': 6, 'line-opacity': 0.85 },
}
export const routeRecomCasing: LayerProps = {
  id: 'decea-recom-casing',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Recom'],
  paint: { 'line-color': '#ffffff', 'line-width': 5, 'line-opacity': 0.8, 'line-dasharray': [5, 2] },
}
export const routeObrig: LayerProps = {
  id: 'decea-obrig',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Obrig'],
  paint: { 'line-color': '#D20A2E', 'line-width': 3, 'line-opacity': 1 },
}
export const routeRecom: LayerProps = {
  id: 'decea-recom',
  type: 'line',
  filter: ['==', ['get', 'tipo'], 'Recom'],
  paint: { 'line-color': '#0000CD', 'line-width': 2.2, 'line-opacity': 1, 'line-dasharray': [5, 2] },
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
