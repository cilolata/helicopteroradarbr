import { Aircraft } from '../interfaces/aircraft'

// Noise source model: typical helicopter main rotor ≈ 93 dB at 50 m
const L0_DB = 93
const D0_M  = 50

export const NOISE_LEVELS = [
  { db: 70, color: '#ef4444', label: '≥ 70 dB' },
  { db: 60, color: '#f97316', label: '≥ 60 dB' },
  { db: 50, color: '#facc15', label: '≥ 50 dB' },
] as const

// Slant range (metres) at which level drops to threshold
function slantRangeM(thresholdDb: number): number {
  return D0_M * Math.pow(10, (L0_DB - thresholdDb) / 20)
}

function circlePolygon(lat: number, lon: number, radiusM: number, steps = 64): number[][] {
  const dLat = radiusM / 111320
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180))
  const coords: number[][] = []
  for (let i = 0; i <= steps; i++) {
    const angle = (i * 2 * Math.PI) / steps
    coords.push([lon + dLon * Math.cos(angle), lat + dLat * Math.sin(angle)])
  }
  return coords
}

export function buildNoiseGeoJson(aircrafts: Aircraft[]) {
  const features: object[] = []

  for (const ac of aircrafts) {
    if (!ac.altitude || ac.altitude <= 0) continue
    const hM = ac.altitude * 0.3048

    // Render largest ring first so louder rings paint on top
    for (const level of [...NOISE_LEVELS].reverse()) {
      const dMax = slantRangeM(level.db)
      // Helicopter too high for this threshold to reach ground
      if (hM >= dMax) continue
      const rM = Math.sqrt(dMax * dMax - hM * hM)

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [circlePolygon(ac.lat, ac.lon, rM)],
        },
        properties: { color: level.color, db: level.db },
      })
    }
  }

  return { type: 'FeatureCollection', features }
}
