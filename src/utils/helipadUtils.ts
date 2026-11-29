import { Helipad } from '../types/helipad'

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

export function nearestHelipad(hp: Helipad, all: Helipad[]): { name: string; dist: number } | null {
  let best: { name: string; dist: number } | null = null
  for (const other of all) {
    if (other === hp) continue
    const d = distanceM(hp.lat, hp.lon, other.lat, other.lon)
    if (!best || d < best.dist) best = { name: other.name, dist: d }
  }
  return best
}

export function fmtDist(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`
}
