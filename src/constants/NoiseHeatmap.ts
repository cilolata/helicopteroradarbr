import type { FeatureCollection } from 'geojson'
import { SECTOR_R } from '../utils/exposureUtils'
import { metersToPixels } from '../utils/noiseUtils'

// Stable empty seed — react-map-gl only calls setData when the reference changes.
export const EMPTY_GEO: FeatureCollection = { type: 'FeatureCollection', features: [] }

// Sector dots: sub-200 ms updates produce no visible difference given SECTOR_R=134 m.
export const UPDATE_MS = 200

// Rings: ~15 fps keeps them glued to the marker lerp with minimal setData cost.
export const RINGS_UPDATE_MS = 66

// Above this baro altitude the 60 dB isoline no longer reaches SP ground level
// (SP terrain ≈ 760 m MSL → ~8 500 ft baro ≈ 7 740 ft AGL).
export const MAX_DOT_ALT_FT = 8_500

// MapLibre's interpolate does NOT extrapolate past the outermost stops, so stops
// must span the full zoom range (0–22). Exponential base 2 gives exact geographic
// scale at every intermediate zoom.
export const CIRCLE_RADIUS = [
  'interpolate',
  ['exponential', 2],
  ['zoom'],
  0,
  metersToPixels(SECTOR_R, 0),
  22,
  metersToPixels(SECTOR_R, 22),
] as unknown as number

export const PAINT = {
  'circle-radius': CIRCLE_RADIUS,
  'circle-blur': 0.6,
  'circle-color': [
    'interpolate',
    ['linear'],
    ['get', 'db'],
    65,
    '#FFEB3B', // ≥60 dB band
    75,
    '#FF9800', // ≥70 dB band
    85,
    '#FF3D00', // ≥80 dB band
  ] as unknown as string,
  // Dots add residential texture; rings communicate extent — keep dots subtle.
  'circle-opacity': ['interpolate', ['linear'], ['get', 'db'], 65, 0.25, 75, 0.4, 85, 0.55] as unknown as number,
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
