import { Helipad } from '../interfaces/helipad'

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R  = 6371000
  const dL = ((lat2 - lat1) * Math.PI) / 180
  const dl = ((lon2 - lon1) * Math.PI) / 180
  const a  =
    Math.sin(dL / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dl / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export interface NearestHelipad {
  name: string
  dist: number
  lat:  number
  lon:  number
}

export function nearestHelipads(hp: Helipad, all: Helipad[], n = 2): NearestHelipad[] {
  const results: NearestHelipad[] = []
  for (const other of all) {
    if (other === hp) continue
    results.push({ name: other.name, dist: distanceM(hp.lat, hp.lon, other.lat, other.lon), lat: other.lat, lon: other.lon })
  }
  return results.sort((a, b) => a.dist - b.dist).slice(0, n)
}

export function helipadsWithinRadius(hp: Helipad, all: Helipad[], radiusM: number): NearestHelipad[] {
  const results: NearestHelipad[] = []
  for (const other of all) {
    if (other === hp) continue
    const d = distanceM(hp.lat, hp.lon, other.lat, other.lon)
    if (d <= radiusM) results.push({ name: other.name, dist: d, lat: other.lat, lon: other.lon })
  }
  return results.sort((a, b) => a.dist - b.dist)
}

export function fmtDist(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`
}

export function helipadLineKey(lat1: number, lon1: number, lat2: number, lon2: number): string {
  return `${lat1},${lon1},${lat2},${lon2}`
}

export function cycleLabel(diurno: number | null, vesp: number | null): string {
  const d = diurno ?? 0
  const v = vesp ?? 0
  if (d === 0 && v === 0) return '0 ciclos'
  if (v === 0) return `${d} diurno${d !== 1 ? 's' : ''}`
  return `${d}d + ${v}n`
}
