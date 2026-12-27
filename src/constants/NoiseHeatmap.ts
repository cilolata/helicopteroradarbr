import type { FeatureCollection } from 'geojson'
import { metersToPixels } from '../utils/noiseUtils'

// Stable empty seed — react-map-gl only calls setData when the reference changes.
export const EMPTY_GEO: FeatureCollection = { type: 'FeatureCollection', features: [] }

// Building dots: sub-200 ms updates produce no visible difference.
export const UPDATE_MS = 200

// Rings: ~15 fps keeps them glued to the marker lerp with minimal setData cost.
export const RINGS_UPDATE_MS = 66

// Above this baro altitude the 60 dB isoline no longer reaches SP ground level
// (SP terrain ≈ 760 m MSL → ~8 500 ft baro ≈ 7 740 ft AGL).
export const MAX_DOT_ALT_FT = 8_500

// MapLibre's interpolate does NOT extrapolate past the outermost stops, so stops
// must span the full zoom range (0–22). Exponential base 2 gives exact geographic
// scale at every intermediate zoom.
function circleRadius(radiusM: number) {
  return [
    'interpolate',
    ['exponential', 2],
    ['zoom'],
    0,
    metersToPixels(radiusM, 0),
    22,
    metersToPixels(radiusM, 22),
  ] as unknown as number
}

const NOISE_COLOR = [
  'interpolate',
  ['linear'],
  ['get', 'db'],
  65, '#FFEB3B', // ≥60 dB band
  75, '#FF9800', // ≥70 dB band
  85, '#FF3D00', // ≥80 dB band
] as unknown as string

// Fallback paint — sector centroids (~27k points, ~268 m apart): use 134 m circles
// so the heatmap looks smooth at city zoom even without buildings.json.
export const PAINT_SECTORS = {
  'circle-radius': circleRadius(134),
  'circle-blur': 0.6,
  'circle-color': NOISE_COLOR,
  'circle-opacity': ['interpolate', ['linear'], ['get', 'db'], 65, 0.25, 75, 0.4, 85, 0.55] as unknown as number,
}

// Buildings paint — GeoSampa edificações (~300k points, ~40 m apart): use 40 m
// circles that resolve into individual buildings at neighbourhood zoom.
export const PAINT_BUILDINGS = {
  'circle-radius': circleRadius(40),
  'circle-blur': 0.5,
  'circle-color': NOISE_COLOR,
  'circle-opacity': ['interpolate', ['linear'], ['get', 'db'], 65, 0.3, 75, 0.45, 85, 0.65] as unknown as number,
}

// Default export kept for backwards compat — resolved at runtime by NoiseHeatmap.
export const PAINT = PAINT_SECTORS

// Track heatmap — same palette, lower opacity (historical, not live).
export const TRACK_PAINT_SECTORS = {
  'circle-radius': circleRadius(134),
  'circle-blur': 0.75,
  'circle-color': NOISE_COLOR,
  'circle-opacity': ['interpolate', ['linear'], ['get', 'db'], 65, 0.14, 75, 0.22, 85, 0.32] as unknown as number,
}

export const TRACK_PAINT_BUILDINGS = {
  'circle-radius': circleRadius(40),
  'circle-blur': 0.65,
  'circle-color': NOISE_COLOR,
  'circle-opacity': ['interpolate', ['linear'], ['get', 'db'], 65, 0.17, 75, 0.27, 85, 0.38] as unknown as number,
}

// Same band palette as the sector dots.
export const RING_COLOR = [
  'match',
  ['get', 'band'],
  80,
  '#FF3D00',
  70,
  '#FF9800',
  '#FFEB3B', // 60 dB (default)
] as unknown as string

export const RING_FILL_PAINT = {
  'fill-color': RING_COLOR,
  'fill-opacity': ['match', ['get', 'band'], 80, 0.18, 70, 0.14, 0.1] as unknown as number,
}

export const RING_LINE_PAINT = {
  'line-color': RING_COLOR,
  'line-width': 1.5,
  'line-opacity': 0.8,
}
