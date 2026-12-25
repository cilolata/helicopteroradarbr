import type { FeatureCollection } from 'geojson'

// Stable empty seed — react-map-gl only calls setData when the reference changes.
export const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }
