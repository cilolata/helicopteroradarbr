// ATENÇÃO: As constantes e funções de propagação de ruído deste arquivo são
// espelhadas em backend/src/lib/noise-model.ts — mantenha ambos em sincronia.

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

// Altitude usada quando não há dado (pousado/heliporto): 30 m acima do terreno de SP.
// Representa operação em rooftop típico do centro — quanto mais baixo, maior o impacto.
export const HELIPAD_ALT_FT = Math.round((SP_MSL_M + 30) / FEET_TO_M) // ≈ 2592 ft

/**
 * Altitude efetiva (ft baro MSL) para o modelo de ruído: usa a altitude ADS-B
 * quando disponível e acima do piso de heliporto; caso contrário assume
 * HELIPAD_ALT_FT (operação baixa/rooftop — pior caso de ruído).
 */
export function effectiveAltFt(altitude?: number | null): number {
  return (altitude && altitude > HELIPAD_ALT_FT) ? altitude : HELIPAD_ALT_FT
}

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
  return (meters * Math.pow(2, zoom) * 512) / (2 * Math.PI * 6378137 * SP_LAT_COS)
}
