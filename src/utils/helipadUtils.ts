import type { FeatureCollection } from 'geojson'
import type { Helipad } from '../interfaces/helipad'

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000
  const dL = ((lat2 - lat1) * Math.PI) / 180
  const dl = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dL / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dl / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export interface NearestHelipad {
  name: string
  dist: number
  lat: number
  lon: number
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

/**
 * Remove todas as linhas que tocam o heliponto em (lat, lon) — usado ao
 * escondê-lo. Retorna o próprio Set quando nada muda (preserva identidade
 * para o setState não re-renderizar à toa).
 */
export function removeLinesTouching(keys: Set<string>, lat: number, lon: number): Set<string> {
  const coord = `${lat},${lon}`
  const next = new Set<string>()
  for (const key of keys) {
    const parts = key.split(',')
    if (`${parts[0]},${parts[1]}` !== coord && `${parts[2]},${parts[3]}` !== coord) next.add(key)
  }
  return next.size === keys.size ? keys : next
}

/** Alterna a presença de uma linha heliponto↔heliponto no Set (imutável). */
export function toggleLineKey(keys: Set<string>, key: string): Set<string> {
  const next = new Set(keys)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  return next
}

export function cycleLabel(diurno: number | null, vesp: number | null): string {
  const d = diurno ?? 0
  const v = vesp ?? 0
  if (d === 0 && v === 0) return '0 ciclos'
  if (v === 0) return `${d} diurno${d !== 1 ? 's' : ''}`
  return `${d}d + ${v}n`
}

export function sortWeight(hp: Helipad): number {
  if (hp.ctlu.status === 'Deferido') return 2
  if (hp.eiv.status === 'Deferido') return 1
  return 0
}

export function bestCycles(hp: Helipad): number {
  if (hp.ctlu.status === 'Deferido') return (hp.ctlu.ciclo_diurno ?? 0) + (hp.ctlu.ciclo_vespertino ?? 0)
  if (hp.eiv.status === 'Deferido') return (hp.eiv.ciclo_diurno ?? 0) + (hp.eiv.ciclo_vespertino ?? 0)
  return 0
}

export function helipadMarkerColor(hp: Helipad): string {
  if (hp.ctlu.status === 'Deferido') return 'bg-white border-emerald-500 text-emerald-700 shadow-emerald-500/40'
  if (hp.eiv.status === 'Deferido') return 'bg-white border-sky-500     text-sky-700     shadow-sky-500/40'
  return 'bg-white border-slate-400 text-slate-600 shadow-slate-400/30'
}

export function helipadLineKeysToGeoJson(keys: Set<string>): FeatureCollection | null {
  if (keys.size === 0) return null
  const features = Array.from(keys).map((k) => {
    const [lat1, lon1, lat2, lon2] = k.split(',').map(Number)
    return {
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [lon1, lat1],
          [lon2, lat2],
        ],
      },
      properties: {},
    }
  })
  return { type: 'FeatureCollection' as const, features }
}
