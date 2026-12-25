import { describe, it, expect } from 'vitest'
import { noiseRingsGeoJson } from '../utils/noiseRings'
import { noiseRadiusM, HELIPAD_ALT_FT } from '../utils/noiseUtils'
import type { Aircraft } from '../interfaces/aircraft'

/**
 * Anéis de isólinha: polígonos geográficos exatos centrados na aeronave.
 * Verificamos a geometria por distância haversine real (R = 6371 km) — a
 * projeção equiretangular do gerador deve concordar dentro de 1%.
 */

// ─── fixtures ────────────────────────────────────────────────────────────────

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    icao_hex: 'E48832',
    callsign: 'PPAIS',
    altitude: 3500,
    ground_speed: 60,
    track: 90,
    vert_rate: 0,
    lat: -23.56,
    lon: -46.64,
    on_ground: 0,
    captured_at: new Date().toISOString(),
    type: 'helicopter',
    ...overrides,
  }
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = Math.PI / 180
  const dLat = (lat2 - lat1) * toRad
  const dLon = (lon2 - lon1) * toRad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

// ─── geometria ───────────────────────────────────────────────────────────────

describe('noiseRingsGeoJson — geometria', () => {
  const ac = makeAircraft({ altitude: 3500 })
  const geo = noiseRingsGeoJson([ac])

  it('todo vértice da banda 60 está a ≈ noiseRadiusM(3500, 60) do centro (±1%)', () => {
    const expected = noiseRadiusM(3500, 60)
    expect(expected).toBeGreaterThan(0)

    const band60 = geo.features.filter((f) => f.properties!.band === 60)
    expect(band60.length).toBe(1)

    for (const [lon, lat] of band60[0].geometry.coordinates[0]) {
      const d = haversineM(ac.lat, ac.lon, lat, lon)
      expect(Math.abs(d - expected) / expected).toBeLessThan(0.01)
    }
  })

  it('anel é fechado: primeiro e último vértices idênticos', () => {
    for (const f of geo.features) {
      const ring = f.geometry.coordinates[0]
      expect(ring.length).toBe(65) // 64 vértices + fechamento
      expect(ring[ring.length - 1]).toEqual(ring[0])
    }
  })

  it('a 3500 ft não existe banda 80 (R80 = 0 nessa altitude)', () => {
    expect(noiseRadiusM(3500, 80)).toBe(0)
    expect(geo.features.some((f) => f.properties!.band === 80)).toBe(false)
  })
})

// ─── altitude ausente ────────────────────────────────────────────────────────

describe('noiseRingsGeoJson — altitude ausente usa HELIPAD_ALT_FT', () => {
  it('altitude null → três bandas (60, 70, 80)', () => {
    expect(noiseRadiusM(HELIPAD_ALT_FT, 80)).toBeGreaterThan(0)
    const geo = noiseRingsGeoJson([makeAircraft({ altitude: null })])
    const bands = geo.features.map((f) => f.properties!.band)
    expect(bands).toContain(60)
    expect(bands).toContain(70)
    expect(bands).toContain(80)
  })

  it('altitude 0 → mesmas três bandas', () => {
    const geo = noiseRingsGeoJson([makeAircraft({ altitude: 0 })])
    expect(geo.features).toHaveLength(3)
  })
})

// ─── ordem de renderização ───────────────────────────────────────────────────

describe('noiseRingsGeoJson — ordem das bandas', () => {
  it('banda 80 vem depois da banda 60 no array (renderiza por cima)', () => {
    const geo = noiseRingsGeoJson([makeAircraft({ altitude: null })])
    const bands = geo.features.map((f) => f.properties!.band)
    expect(bands.indexOf(80)).toBeGreaterThan(bands.indexOf(60))
    expect(bands.indexOf(70)).toBeGreaterThan(bands.indexOf(60))
  })

  it('sem aeronaves → FeatureCollection vazia', () => {
    expect(noiseRingsGeoJson([]).features).toEqual([])
  })
})
