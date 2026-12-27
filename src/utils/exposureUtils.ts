// ATENÇÃO: As constantes e funções relevantes deste arquivo são espelhadas em
// backend/src/lib/noise-model.ts — mantenha ambos em sincronia.

/**
 * Contagem de moradores expostos ao ruído de helicópteros.
 *
 * Modelo: mesmo ISO 9613-2 de noiseUtils.ts (L_REF=90 dB @ 100 m, α=1.9 dB/km).
 * Bandas: 60 dB (audível), 70 dB (incômodo significativo), 80 dB (severo).
 *
 * Algoritmo:
 *   - Grid espacial de células (~1 km) → só verifica blocos próximos.
 *   - Cada setor censitário é modelado como um círculo de raio SECTOR_R
 *     (raiz do raio médio dos 26.889 setores de SP: √(1521 km²/26889/π) ≈ 134 m).
 *     Usamos a fração de sobreposição (área de lente) entre o círculo do setor
 *     e cada anel de ruído — eliminando falsos-zeros quando o centróide está
 *     levemente fora da isólinha mas parte da população está dentro.
 *   - Nível mais alto prevalece quando um setor está sob dois helicópteros.
 */

import type { FeatureCollection, Point } from 'geojson'
import type { Aircraft } from '../interfaces/aircraft'
import { effectiveAltFt, noiseRadiusM, SP_LAT_COS } from './noiseUtils'

// ---- Tipos públicos -------------------------------------------------------

export interface Blocks {
  lat0: number
  lon0: number
  scale: number
  lat: number[]
  lon: number[]
  pop: number[]
  dist?: number[]
  districts?: Array<{ code: string; name: string }>
}

export interface ExposureResult {
  db60: number // moradores com ≥ 60 dB(A)
  db70: number // moradores com ≥ 70 dB(A)
  db80: number // moradores com ≥ 80 dB(A)
}

// ---- Grid espacial --------------------------------------------------------

const CELL_DEG = 0.009 // ~1 km por célula
const M_PER_DEG = 111_320 // metros por grau de latitude
const LON_SCALE = SP_LAT_COS // fator de longitude → metros

function cellKey(lat: number, lon: number): number {
  return Math.trunc(lat / CELL_DEG) * 100_000 + Math.trunc(lon / CELL_DEG)
}

export interface BlockIndex {
  lat: Float64Array
  lon: Float64Array
  pop: Int32Array
  grid: Map<number, number[]>
  dist?: Int32Array
  districts?: Array<{ code: string; name: string }>
}

/** Minimal spatial index — only lat/lon needed for the visual heatmap. */
export interface SpatialIndex {
  lat: Float64Array
  lon: Float64Array
  grid: Map<number, number[]>
}

/** Index built from buildings.json (GeoSampa edificações). */
export interface BuildingIndex extends SpatialIndex {}

/** Pre-processes buildings.json (lat/lon only, no population). */
export function buildBuildingIndex(buildings: { lat0: number; lon0: number; scale: number; lat: number[]; lon: number[] }): BuildingIndex {
  const n = buildings.lat.length
  const lat = new Float64Array(n)
  const lon = new Float64Array(n)

  for (let i = 0; i < n; i++) {
    lat[i] = buildings.lat0 + buildings.lat[i] / buildings.scale
    lon[i] = buildings.lon0 + buildings.lon[i] / buildings.scale
  }

  const grid = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const key = cellKey(lat[i], lon[i])
    const cell = grid.get(key)
    if (cell) cell.push(i)
    else grid.set(key, [i])
  }

  return { lat, lon, grid }
}

/** Pré-processa os blocks.json uma única vez para lookups rápidos. */
export function buildBlockIndex(blocks: Blocks): BlockIndex {
  const n = blocks.pop.length
  const lat = new Float64Array(n)
  const lon = new Float64Array(n)
  const pop = new Int32Array(n)

  for (let i = 0; i < n; i++) {
    lat[i] = blocks.lat0 + blocks.lat[i] / blocks.scale
    lon[i] = blocks.lon0 + blocks.lon[i] / blocks.scale
    pop[i] = blocks.pop[i]
  }

  const grid = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const key = cellKey(lat[i], lon[i])
    const cell = grid.get(key)
    if (cell) cell.push(i)
    else grid.set(key, [i])
  }

  const dist = blocks.dist ? new Int32Array(blocks.dist) : undefined
  const districts = blocks.districts ?? undefined

  return { lat, lon, pop, grid, dist, districts }
}

// ---- Sobreposição de círculos (área de lente) ----------------------------

/**
 * Raio estimado de um setor censitário médio de SP.
 * Derivado de: √(1.521 × 10⁹ m² / 26.889 / π) ≈ 134 m.
 */
export const SECTOR_R = 134

/**
 * Fração da área do círculo r1 (centrado a distância d) que cai dentro
 * do círculo r2 (centrado na origem). Retorna [0, 1].
 */
function overlapFraction(d: number, r1: number, r2: number): number {
  if (r2 <= 0 || r1 <= 0) return 0
  if (d >= r1 + r2) return 0 // sem sobreposição
  if (d + r1 <= r2) return 1 // setor totalmente dentro do anel
  if (d + r2 <= r1) {
    // anel totalmente dentro do setor — fração proporcional às áreas
    return (r2 * r2) / (r1 * r1)
  }
  // caso geral: área de lente (interseção de dois círculos)
  const a1 = Math.acos(Math.min(1, Math.max(-1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1))))
  const a2 = Math.acos(Math.min(1, Math.max(-1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))))
  const tri = Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)))
  const area = r1 * r1 * a1 + r2 * r2 * a2 - 0.5 * tri
  return Math.min(1, area / (Math.PI * r1 * r1))
}

// ---- Cálculo de exposição -------------------------------------------------

/**
 * Calcula quantos moradores estão dentro de cada isólinha de ruído agora.
 * Retorna zeros se não há aeronaves com altitude válida.
 *
 * Para cada setor censitário, computa a fração de sua área dentro de cada
 * anel de ruído (60/70/80 dB) usando sobreposição de círculos.
 * Um setor cujo centróide está 150 m fora da isólinha ainda contribui ~25%
 * da sua população — eliminando falsos-zeros nos anéis mais estreitos.
 *
 * Para deduplicação entre aeronaves: mantém a fração máxima em cada band
 * — um morador é contado apenas uma vez, na faixa mais severa.
 */
export function computeExposure(aircrafts: Aircraft[], idx: BlockIndex): ExposureResult {
  const n = idx.pop.length
  // Fração máxima de cada setor exposta a cada nível (cumulativo: ≥X dB)
  const maxF60 = new Float32Array(n)
  const maxF70 = new Float32Array(n)
  const maxF80 = new Float32Array(n)
  const touched: number[] = []

  for (const ac of aircrafts) {
    const altFt = effectiveAltFt(ac.altitude)

    const R60 = noiseRadiusM(altFt, 60)
    if (R60 <= 0) continue
    const R70 = noiseRadiusM(altFt, 70)
    const R80 = noiseRadiusM(altFt, 80)

    // Células do grid a verificar (bounding-box + margem de um setor)
    const searchR = R60 + SECTOR_R
    const span = Math.ceil(searchR / (CELL_DEG * M_PER_DEG)) + 1
    const ci = Math.trunc(ac.lat / CELL_DEG)
    const cj = Math.trunc(ac.lon / CELL_DEG)

    for (let gi = ci - span; gi <= ci + span; gi++) {
      for (let gj = cj - span; gj <= cj + span; gj++) {
        const list = idx.grid.get(gi * 100_000 + gj)
        if (!list) continue

        for (const b of list) {
          const dy = (idx.lat[b] - ac.lat) * M_PER_DEG
          const dx = (idx.lon[b] - ac.lon) * M_PER_DEG * LON_SCALE
          const groundM = Math.sqrt(dx * dx + dy * dy)

          if (groundM > searchR) continue

          const f60 = overlapFraction(groundM, SECTOR_R, R60)
          if (f60 === 0) continue

          // Primeiro helicóptero a tocar este setor → adiciona à lista
          if (maxF60[b] === 0) touched.push(b)

          if (f60 > maxF60[b]) maxF60[b] = f60
          if (R70 > 0) {
            const f70 = overlapFraction(groundM, SECTOR_R, R70)
            if (f70 > maxF70[b]) maxF70[b] = f70
          }
          if (R80 > 0) {
            const f80 = overlapFraction(groundM, SECTOR_R, R80)
            if (f80 > maxF80[b]) maxF80[b] = f80
          }
        }
      }
    }
  }

  let db60 = 0,
    db70 = 0,
    db80 = 0
  for (const b of touched) {
    const p = idx.pop[b]
    db60 += p * maxF60[b]
    db70 += p * maxF70[b]
    db80 += p * maxF80[b]
    maxF60[b] = 0
    maxF70[b] = 0
    maxF80[b] = 0
  }

  return {
    db60: Math.round(db60),
    db70: Math.round(db70),
    db80: Math.round(db80),
  }
}

// ---- Heatmap por setor censitário ----------------------------------------

/** Um setor censitário afetado pelo ruído, com dB representativo para coloração. */
export interface NoisyBlock {
  lat: number
  lon: number
  /** Valor representativo: 65 (banda ≥60 dB), 75 (≥70 dB), 85 (≥80 dB). */
  db: number
}

/** Posição mínima necessária para cálculo de ruído (lat, lon, altitude opcional). */
export interface AcPosition {
  lat: number
  lon: number
  altitude?: number | null
}

/**
 * Retorna as edificações cujo centróide está dentro da isólinha de 60 dB,
 * cada uma com um dB representativo para renderização como heatmap.
 *
 * Um ponto é incluído na banda X somente se seu centróide está dentro da
 * isólinha RX dB (groundM < RX). Quando múltiplas aeronaves (ou posições de
 * percurso) afetam o mesmo ponto, prevalece a banda mais severa.
 *
 * Aceita Aircraft[] ou qualquer array que satisfaça AcPosition.
 */
export function computeNoisyBlocks(aircrafts: AcPosition[], idx: SpatialIndex): NoisyBlock[] {
  const n = idx.lat.length
  const maxBand = new Uint8Array(n) // 0=nenhum, 1=≥60dB, 2=≥70dB, 3=≥80dB
  const touched: number[] = []

  for (const ac of aircrafts) {
    const altFt = effectiveAltFt(ac.altitude)
    const R60 = noiseRadiusM(altFt, 60)
    if (R60 <= 0) continue
    const R70 = noiseRadiusM(altFt, 70)
    const R80 = noiseRadiusM(altFt, 80)

    // Raio de varredura do grid (margem de um setor); o filtro final é groundM < R60
    const searchR = R60 + SECTOR_R
    const span = Math.ceil(searchR / (CELL_DEG * M_PER_DEG)) + 1
    const ci = Math.trunc(ac.lat / CELL_DEG)
    const cj = Math.trunc(ac.lon / CELL_DEG)

    for (let gi = ci - span; gi <= ci + span; gi++) {
      for (let gj = cj - span; gj <= cj + span; gj++) {
        const list = idx.grid.get(gi * 100_000 + gj)
        if (!list) continue

        for (const b of list) {
          const dy = (idx.lat[b] - ac.lat) * M_PER_DEG
          const dx = (idx.lon[b] - ac.lon) * M_PER_DEG * LON_SCALE
          const groundM = Math.sqrt(dx * dx + dy * dy)
          if (groundM >= R60) continue

          // Banda = isólinha mais severa que contém o centróide do setor
          const band = R80 > 0 && groundM < R80 ? 3 : R70 > 0 && groundM < R70 ? 2 : 1

          if (maxBand[b] === 0) touched.push(b)
          if (band > maxBand[b]) maxBand[b] = band
        }
      }
    }
  }

  const result: NoisyBlock[] = []
  for (const b of touched) {
    result.push({
      lat: idx.lat[b],
      lon: idx.lon[b],
      db: maxBand[b] === 3 ? 85 : maxBand[b] === 2 ? 75 : 65,
    })
  }
  return result
}

/**
 * Exposição acumulada ao longo de um percurso: calcula as edificações dentro
 * da isólinha de ruído em CADA ponto do trajeto e retorna a união com a pior
 * faixa observada em cada edificação.
 *
 * altFt: altitude da aeronave (barométrica MSL, ft). Se ausente usa HELIPAD_ALT_FT.
 * Usa a mesma lógica de computeNoisyBlocks — cada ponto do percurso vira uma
 * "aeronave fantasma" com aquela posição e altitude.
 */
export function computeTrackNoisyBlocks(
  trackPath: [number, number][],
  altFt: number | null | undefined,
  idx: SpatialIndex,
): NoisyBlock[] {
  if (trackPath.length === 0) return []
  const acs: AcPosition[] = trackPath.map(([lat, lon]) => ({ lat, lon, altitude: altFt }))
  return computeNoisyBlocks(acs, idx)
}

// ---- Distritos afetados por aeronave ----------------------------------------

export interface AffectedDistrict {
  name: string
  residents: number
}

/**
 * Retorna os distritos com moradores dentro da isólinha de 70 dB da aeronave,
 * ordenados por moradores afetados (maior primeiro).
 */
export function computeAffectedDistricts(ac: Aircraft, idx: BlockIndex, maxResults = 4): AffectedDistrict[] {
  if (!idx.dist || !idx.districts) return []

  const altFt = effectiveAltFt(ac.altitude)
  const R70 = noiseRadiusM(altFt, 70)
  if (R70 <= 0) return []

  const distMap = new Map<number, number>()

  const searchR = R70 + SECTOR_R
  const span = Math.ceil(searchR / (CELL_DEG * M_PER_DEG)) + 1
  const ci = Math.trunc(ac.lat / CELL_DEG)
  const cj = Math.trunc(ac.lon / CELL_DEG)

  for (let gi = ci - span; gi <= ci + span; gi++) {
    for (let gj = cj - span; gj <= cj + span; gj++) {
      const list = idx.grid.get(gi * 100_000 + gj)
      if (!list) continue
      for (const b of list) {
        const dy = (idx.lat[b] - ac.lat) * M_PER_DEG
        const dx = (idx.lon[b] - ac.lon) * M_PER_DEG * LON_SCALE
        const groundM = Math.sqrt(dx * dx + dy * dy)
        if (groundM >= searchR) continue
        const f = overlapFraction(groundM, SECTOR_R, R70)
        if (f <= 0) continue
        const di = idx.dist[b]
        distMap.set(di, (distMap.get(di) ?? 0) + f * idx.pop[b])
      }
    }
  }

  return Array.from(distMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxResults)
    .map(([di, residents]) => ({
      name: idx.districts?.[di]?.name ?? '',
      residents: Math.round(residents),
    }))
    .filter((d) => d.name)
}

/** Converte os setores ruidosos no GeoJSON consumido pela source do heatmap. */
export function noisyBlocksToGeoJson(blocks: NoisyBlock[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: blocks.map((b) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [b.lon, b.lat] },
      properties: { db: b.db },
    })),
  }
}
