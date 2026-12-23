// São Paulo latitude used for the metres→pixels projection
export const SP_LAT_COS = Math.cos(-23.55 * Math.PI / 180)

// --- Noise propagation model (ISO 9613-2, free-field, point source) ---
//
// Reference level calibrated to medium-heavy turbine helicopters (AW109/AW139/AS350
// family) which dominate the SP fleet. L_REF = 90 dB(A) at 100 m slant distance is
// a conservative estimate consistent with published certification data (ICAO Annex 16
// Chapter 11) and NPS 2007 field measurements.
//
// α = 1.9 dB/km: atmospheric absorption (conservative low-end estimate).
// At the dominant helicopter frequency range (500–2000 Hz), ISO 9613-1 / EASA NOISE-SC03
// give α = 3–10 dB/km. Using a low value intentionally over-estimates noise radius —
// appropriate for a community-awareness tool.
//
// Altitude input is barometric feet MSL (as reported by ADS-B). The model subtracts
// SP's mean terrain elevation to obtain AGL before propagation.
const L_REF_DB  = 90    // dB(A) at D_REF_M slant distance
const D_REF_M   = 100   // reference slant distance (m)
const ALPHA_DBK = 1.9   // atmospheric absorption (dB/km)
const FEET_TO_M = 0.3048
const SP_MSL_M  = 760   // mean SP terrain elevation above MSL (m)

function slantLp(slantM: number): number {
  return L_REF_DB
    + 20 * Math.log10(D_REF_M / slantM)
    - ALPHA_DBK * (slantM - D_REF_M) / 1000
}

/**
 * Returns the horizontal ground radius (metres) around a helicopter at the
 * given barometric altitude (feet MSL) where instantaneous noise = targetDb.
 * Returns 0 when the aircraft is too high for that level to reach the ground.
 *
 * Uses bisection (50 iterations → sub-millimetre precision).
 */
export function noiseRadiusM(altitudeFt: number, targetDb: number): number {
  const aglM = altitudeFt * FEET_TO_M - SP_MSL_M
  if (aglM <= 0) return 0
  // If noise directly below (slant = aglM) is already below target, no isoline.
  if (slantLp(aglM) < targetDb) return 0
  let lo = 0, hi = 8000
  for (let i = 0; i < 50; i++) {
    const mid   = (lo + hi) / 2
    const slant = Math.sqrt(aglM * aglM + mid * mid)
    if (slantLp(slant) > targetDb) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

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
