// São Paulo latitude used for the metres→pixels projection
export const SP_LAT_COS = Math.cos(-23.55 * Math.PI / 180)

/**
 * Converts a ground distance in metres to MapLibre pixel radius at a given
 * zoom level, anchored at São Paulo's latitude.
 */
export function metersToPixels(meters: number, zoom: number): number {
  return (meters * Math.pow(2, zoom) * 256) / (2 * Math.PI * 6378137 * SP_LAT_COS)
}

/**
 * Returns the MapLibre zoom-interpolation expression that scales a metre
 * radius correctly as the user zooms in/out.
 */
export function radiusExpr(meters: number): unknown {
  const r10 = metersToPixels(meters, 10)
  return ['interpolate', ['exponential', 2], ['zoom'], 10, r10, 11, r10 * 2]
}

// dB gradient: red (near/loud) → orange → amber → yellow (70 dB limit)
export const COLOR_STOPS: Array<{ t: number; rgb: [number, number, number] }> = [
  { t: 0.00, rgb: [255,  23,  68] },   // ≥85 dB  #FF1744
  { t: 0.33, rgb: [255, 109,   0] },   // ~80 dB  #FF6D00
  { t: 0.66, rgb: [255, 179,   0] },   // ~75 dB  #FFB300
  { t: 1.00, rgb: [255, 235,  59] },   // =70 dB  #FFEB3B
]

/**
 * Maps an expansion phase [0, 1] to a CSS rgb() colour along the dB gradient.
 * Phase 0 = at the helicopter (loudest), phase 1 = 70 dB isoline boundary.
 */
export function phaseToColor(phase: number): string {
  for (let i = 1; i < COLOR_STOPS.length; i++) {
    if (phase <= COLOR_STOPS[i].t) {
      const span = COLOR_STOPS[i].t - COLOR_STOPS[i - 1].t
      const t    = (phase - COLOR_STOPS[i - 1].t) / span
      const a    = COLOR_STOPS[i - 1].rgb
      const b    = COLOR_STOPS[i].rgb
      const r    = Math.round(a[0] + (b[0] - a[0]) * t)
      const g    = Math.round(a[1] + (b[1] - a[1]) * t)
      const bv   = Math.round(a[2] + (b[2] - a[2]) * t)
      return `rgb(${r},${g},${bv})`
    }
  }
  return `rgb(${COLOR_STOPS[COLOR_STOPS.length - 1].rgb.join(',')})`
}
