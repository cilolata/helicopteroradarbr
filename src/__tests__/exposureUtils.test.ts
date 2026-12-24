import { describe, it, expect } from 'vitest'
import {
  buildBlockIndex,
  computeNoisyBlocks,
  computeExposure,
  noisyBlocksToGeoJson,
  SECTOR_R,
} from '../utils/exposureUtils'
import type { Blocks, NoisyBlock } from '../utils/exposureUtils'
import type { Aircraft } from '../interfaces/aircraft'

/**
 * Pipeline do heatmap de ruído:
 *   buildBlockIndex → computeNoisyBlocks → noisyBlocksToGeoJson
 * Testamos cada estágio isolado e a composição completa, sem MapLibre.
 */

// ─── fixtures ────────────────────────────────────────────────────────────────

// Grade 3×3 de setores ao redor do centro de SP, espaçados ~550 m
function makeBlocks(): Blocks {
  const lat0 = -23.56, lon0 = -46.64, scale = 100000
  const lat: number[] = [], lon: number[] = [], pop: number[] = []
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      lat.push(Math.round((i * 0.005) * scale))
      lon.push(Math.round((j * 0.005) * scale))
      pop.push(100)
    }
  }
  return { lat0, lon0, scale, lat, lon, pop }
}

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    icao_hex: 'E48832', callsign: 'PPAIS', owner: null, model: null, operator: null,
    altitude: 3000, ground_speed: 60, track: 90, vert_rate: 0,
    lat: -23.56, lon: -46.64, on_ground: 0,
    captured_at: new Date().toISOString(), type: 'helicopter',
    ...overrides,
  }
}

// ─── buildBlockIndex ─────────────────────────────────────────────────────────

describe('buildBlockIndex', () => {
  it('decodifica as coordenadas delta-encoded de volta ao absoluto', () => {
    const idx = buildBlockIndex(makeBlocks())
    expect(idx.lat).toHaveLength(9)
    // bloco central (i=0, j=0) está exatamente em (lat0, lon0)
    const center = Array.from(idx.lat).findIndex(
      (la, k) => la === -23.56 && idx.lon[k] === -46.64,
    )
    expect(center).toBeGreaterThanOrEqual(0)
  })

  it('indexa todos os blocos no grid espacial', () => {
    const idx = buildBlockIndex(makeBlocks())
    const total = Array.from(idx.grid.values()).reduce((n, cell) => n + cell.length, 0)
    expect(total).toBe(9)
  })
})

// ─── computeNoisyBlocks ──────────────────────────────────────────────────────

describe('computeNoisyBlocks', () => {
  const idx = buildBlockIndex(makeBlocks())

  it('helicóptero baixo sobre o centro marca o setor central na banda mais severa', () => {
    const noisy = computeNoisyBlocks([makeAircraft({ altitude: 3000 })], idx)
    expect(noisy.length).toBeGreaterThan(0)
    const center = noisy.find(b => b.lat === -23.56 && b.lon === -46.64)
    expect(center).toBeDefined()
    expect(center!.db).toBe(85)
  })

  it('sem aeronaves → nenhum setor', () => {
    expect(computeNoisyBlocks([], idx)).toEqual([])
  })

  it('aeronave altíssima (ruído não alcança o solo) → nenhum setor', () => {
    const noisy = computeNoisyBlocks([makeAircraft({ altitude: 40000 })], idx)
    expect(noisy).toEqual([])
  })

  it('dois helicópteros sobre o mesmo setor: prevalece a banda mais severa', () => {
    const low  = makeAircraft({ icao_hex: 'AAA111', altitude: 3000 })
    const high = makeAircraft({ icao_hex: 'BBB222', altitude: 6000 })
    const noisy = computeNoisyBlocks([high, low], idx)
    const center = noisy.find(b => b.lat === -23.56 && b.lon === -46.64)
    expect(center!.db).toBe(85) // banda do mais baixo (mais ruidoso) vence
  })

  it('cada setor aparece no máximo uma vez', () => {
    const noisy = computeNoisyBlocks(
      [makeAircraft({ icao_hex: 'AAA111' }), makeAircraft({ icao_hex: 'BBB222' })],
      idx,
    )
    const keys = noisy.map(b => `${b.lat},${b.lon}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

// ─── computeExposure ─────────────────────────────────────────────────────────

describe('computeExposure', () => {
  const idx = buildBlockIndex(makeBlocks())

  it('bandas são cumulativas: db60 ≥ db70 ≥ db80', () => {
    const { db60, db70, db80 } = computeExposure([makeAircraft({ altitude: 3000 })], idx)
    expect(db60).toBeGreaterThanOrEqual(db70)
    expect(db70).toBeGreaterThanOrEqual(db80)
    expect(db60).toBeGreaterThan(0)
  })

  it('sem aeronaves → exposição zero', () => {
    expect(computeExposure([], idx)).toEqual({ db60: 0, db70: 0, db80: 0 })
  })

  it('morador não é contado duas vezes com dois helicópteros sobrepostos', () => {
    const one = computeExposure([makeAircraft()], idx)
    const two = computeExposure(
      [makeAircraft({ icao_hex: 'AAA111' }), makeAircraft({ icao_hex: 'BBB222' })],
      idx,
    )
    expect(two.db60).toBe(one.db60) // mesma posição/altitude → mesma contagem
  })
})

// ─── noisyBlocksToGeoJson ────────────────────────────────────────────────────

describe('noisyBlocksToGeoJson', () => {
  const blocks: NoisyBlock[] = [
    { lat: -23.56, lon: -46.64, db: 85 },
    { lat: -23.57, lon: -46.65, db: 65 },
  ]

  it('converte cada setor em Feature<Point> com coordinates [lon, lat]', () => {
    const geo = noisyBlocksToGeoJson(blocks)
    expect(geo.type).toBe('FeatureCollection')
    expect(geo.features).toHaveLength(2)
    expect(geo.features[0].geometry.coordinates).toEqual([-46.64, -23.56]) // GeoJSON é lon-first
    expect(geo.features[0].properties).toEqual({ db: 85 })
  })

  it('lista vazia → FeatureCollection vazia', () => {
    expect(noisyBlocksToGeoJson([]).features).toEqual([])
  })
})

// ─── pipeline completo ───────────────────────────────────────────────────────

describe('pipeline buildBlockIndex → computeNoisyBlocks → noisyBlocksToGeoJson', () => {
  it('produz GeoJSON válido direto dos blocks crus', () => {
    const idx = buildBlockIndex(makeBlocks())
    const geo = noisyBlocksToGeoJson(computeNoisyBlocks([makeAircraft()], idx))
    expect(geo.features.length).toBeGreaterThan(0)
    for (const f of geo.features) {
      expect(f.geometry.type).toBe('Point')
      expect([65, 75, 85]).toContain(f.properties!.db)
    }
  })

  it('SECTOR_R continua sendo o raio médio documentado (~134 m)', () => {
    expect(SECTOR_R).toBe(134)
  })
})
