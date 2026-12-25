import { describe, it, expect } from 'vitest'
import {
  buildBlockIndex,
  computeNoisyBlocks,
  computeExposure,
  computeAffectedDistricts,
  noisyBlocksToGeoJson,
  SECTOR_R,
} from '../utils/exposureUtils'
import type { Blocks, BlockIndex, NoisyBlock } from '../utils/exposureUtils'
import { noiseRadiusM, SP_LAT_COS, effectiveAltFt } from '../utils/noiseUtils'
import type { Aircraft } from '../interfaces/aircraft'

/**
 * Pipeline do heatmap de ruído:
 *   buildBlockIndex → computeNoisyBlocks → noisyBlocksToGeoJson
 * Testamos cada estágio isolado e a composição completa, sem MapLibre.
 */

// ─── fixtures ────────────────────────────────────────────────────────────────

// Grade 3×3 de setores ao redor do centro de SP, espaçados ~550 m
function makeBlocks(): Blocks {
  const lat0 = -23.56,
    lon0 = -46.64,
    scale = 100000
  const lat: number[] = [],
    lon: number[] = [],
    pop: number[] = []
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      lat.push(Math.round(i * 0.005 * scale))
      lon.push(Math.round(j * 0.005 * scale))
      pop.push(100)
    }
  }
  return { lat0, lon0, scale, lat, lon, pop }
}

// Fixture com dois distritos para testar computeAffectedDistricts:
//   d0: setores 0 (pop=1000, no centro) e 1 (pop=200, deslocado ~100 m a leste)
//   d1: setor 2 (pop=800, longe ~11 km a sul)
function makeBlocksWithDistricts(): Blocks {
  const lat0 = -23.56,
    lon0 = -46.64,
    scale = 100000
  const dLon100m = Math.round((100 / (111_320 * SP_LAT_COS)) * scale)
  return {
    lat0,
    lon0,
    scale,
    lat: [0, 0, Math.round(-0.1 * scale)],
    lon: [0, dLon100m, 0],
    pop: [1000, 200, 800],
    dist: [0, 0, 1],
    districts: [
      { code: '355030885', name: 'CENTRO' },
      { code: '355030810', name: 'JABAQUARA' },
    ],
  }
}

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    icao_hex: 'E48832',
    callsign: 'PPAIS',
    owner: null,
    model: null,
    operator: null,
    altitude: 3000,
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

// ─── buildBlockIndex ─────────────────────────────────────────────────────────

describe('buildBlockIndex', () => {
  it('decodifica as coordenadas delta-encoded de volta ao absoluto', () => {
    const idx = buildBlockIndex(makeBlocks())
    expect(idx.lat).toHaveLength(9)
    // bloco central (i=0, j=0) está exatamente em (lat0, lon0)
    const center = Array.from(idx.lat).findIndex((la, k) => la === -23.56 && idx.lon[k] === -46.64)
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
    const center = noisy.find((b) => b.lat === -23.56 && b.lon === -46.64)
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
    const low = makeAircraft({ icao_hex: 'AAA111', altitude: 3000 })
    const high = makeAircraft({ icao_hex: 'BBB222', altitude: 6000 })
    const noisy = computeNoisyBlocks([high, low], idx)
    const center = noisy.find((b) => b.lat === -23.56 && b.lon === -46.64)
    expect(center!.db).toBe(85) // banda do mais baixo (mais ruidoso) vence
  })

  it('cada setor aparece no máximo uma vez', () => {
    const noisy = computeNoisyBlocks([makeAircraft({ icao_hex: 'AAA111' }), makeAircraft({ icao_hex: 'BBB222' })], idx)
    const keys = noisy.map((b) => `${b.lat},${b.lon}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

// ─── computeNoisyBlocks: banda por centróide dentro da isólinha ──────────────
//
// Regra atual: um setor entra na banda X somente se seu centróide está a menos
// de RX metros da aeronave (groundM < RX). A regra antiga (sobreposição de
// discos, groundM < RX + SECTOR_R) inflava a área pintada; a extensão exata
// agora é comunicada pelos anéis de isólinha (noiseRings.ts).

describe('computeNoisyBlocks — banda por centróide dentro da isólinha', () => {
  const ALT = 3000
  const R60 = noiseRadiusM(ALT, 60)
  const R70 = noiseRadiusM(ALT, 70)
  const R80 = noiseRadiusM(ALT, 80)

  const lat0 = -23.56,
    lon0 = -46.64

  // Um único setor a exatamente distM a leste da aeronave (mesma latitude).
  // Usa o mesmo LON_SCALE (SP_LAT_COS) do cálculo interno de distância.
  function dbAtDistance(distM: number): number | undefined {
    const scale = 100000
    const dLon = distM / (111_320 * SP_LAT_COS)
    const idx = buildBlockIndex({
      lat0,
      lon0,
      scale,
      lat: [0],
      lon: [Math.round(dLon * scale)],
      pop: [100],
    })
    const noisy = computeNoisyBlocks([makeAircraft({ altitude: ALT, lat: lat0, lon: lon0 })], idx)
    expect(noisy.length).toBeLessThanOrEqual(1)
    return noisy[0]?.db
  }

  it('sanidade: R80 < R70 < R60 e todos > 0 a 3000 ft', () => {
    expect(R80).toBeGreaterThan(0)
    expect(R70).toBeGreaterThan(R80)
    expect(R60).toBeGreaterThan(R70)
  })

  it('centróide dentro de R80 → banda 85', () => {
    expect(dbAtDistance(R80 / 2)).toBe(85)
  })

  it('centróide entre R80 e R70 → banda 75 (regra antiga daria 85 até R80+SECTOR_R)', () => {
    expect(dbAtDistance(R80 + Math.min(SECTOR_R, R70 - R80) / 2)).toBe(75)
  })

  it('centróide entre R70 e R60 → banda 65', () => {
    expect(dbAtDistance((R70 + R60) / 2)).toBe(65)
  })

  it('centróide fora de R60 mas dentro de R60+SECTOR_R → excluído (regra antiga incluía)', () => {
    expect(dbAtDistance(R60 + SECTOR_R / 2)).toBeUndefined()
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
    const two = computeExposure([makeAircraft({ icao_hex: 'AAA111' }), makeAircraft({ icao_hex: 'BBB222' })], idx)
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

// ─── buildBlockIndex com distritos ──────────────────────────────────────────

describe('buildBlockIndex — campos de distrito', () => {
  it('dist e districts ficam undefined quando blocks não os tem', () => {
    const idx = buildBlockIndex(makeBlocks())
    expect(idx.dist).toBeUndefined()
    expect(idx.districts).toBeUndefined()
  })

  it('armazena dist como Int32Array quando blocks.dist está presente', () => {
    const idx = buildBlockIndex(makeBlocksWithDistricts())
    expect(idx.dist).toBeInstanceOf(Int32Array)
    expect(idx.dist!.length).toBe(3)
    expect(Array.from(idx.dist!)).toEqual([0, 0, 1])
  })

  it('copia o array districts do blocks', () => {
    const idx = buildBlockIndex(makeBlocksWithDistricts())
    expect(idx.districts).toHaveLength(2)
    expect(idx.districts![0].name).toBe('CENTRO')
    expect(idx.districts![1].code).toBe('355030810')
  })
})

// ─── computeAffectedDistricts ────────────────────────────────────────────────

describe('computeAffectedDistricts', () => {
  const idxWithDist = buildBlockIndex(makeBlocksWithDistricts())
  const idxNoDist = buildBlockIndex(makeBlocks())

  it('retorna [] quando idx não tem dist (blocks.json sem dados de distrito)', () => {
    expect(computeAffectedDistricts(makeAircraft(), idxNoDist)).toEqual([])
  })

  it('retorna [] quando aeronave está alta demais para R70 atingir o solo', () => {
    // noiseRadiusM(40000, 70): aglM enorme → slantLp << 70 dB → R70 = 0
    const highAc = makeAircraft({ altitude: 40000 })
    expect(computeAffectedDistricts(highAc, idxWithDist)).toEqual([])
  })

  it('aeronave sobre o centro: retorna d0 (CENTRO) com residentes > 0', () => {
    const ac = makeAircraft({ altitude: 3000, lat: -23.56, lon: -46.64 })
    const result = computeAffectedDistricts(ac, idxWithDist)
    expect(result.length).toBeGreaterThan(0)
    expect(result[0].name).toBe('CENTRO')
    expect(result[0].residents).toBeGreaterThan(0)
  })

  it('d1 (longe ~11 km) não aparece quando aeronave está sobre d0', () => {
    const ac = makeAircraft({ altitude: 3000, lat: -23.56, lon: -46.64 })
    const result = computeAffectedDistricts(ac, idxWithDist)
    const names = result.map((d) => d.name)
    expect(names).not.toContain('JABAQUARA')
  })

  it('resultado está ordenado por residentes decrescente', () => {
    // Com os dois setores de d0 dentro de R70, d0 deve ter mais residentes que d1 (que fica fora)
    const ac = makeAircraft({ altitude: 3000, lat: -23.56, lon: -46.64 })
    const result = computeAffectedDistricts(ac, idxWithDist)
    for (let i = 0; i < result.length - 1; i++) {
      expect(result[i].residents).toBeGreaterThanOrEqual(result[i + 1].residents)
    }
  })

  it('residentes são inteiros (Math.round aplicado)', () => {
    const ac = makeAircraft({ altitude: 3000, lat: -23.56, lon: -46.64 })
    const result = computeAffectedDistricts(ac, idxWithDist)
    for (const d of result) {
      expect(Number.isInteger(d.residents)).toBe(true)
    }
  })

  it('maxResults limita o número de distritos retornados', () => {
    const ac = makeAircraft({ altitude: 3000, lat: -23.56, lon: -46.64 })
    // Mesmo que houvesse mais distritos, maxResults=1 deve retornar só 1
    const result = computeAffectedDistricts(ac, idxWithDist, 1)
    expect(result.length).toBeLessThanOrEqual(1)
  })
})
