/**
 * Anéis de isólinha de ruído — polígonos geográficos exatos.
 *
 * Diferente do heatmap por setor censitário (exposureUtils.ts), que só pinta
 * onde existe setor residencial, os anéis desenham a isólinha R60/R70/R80
 * centrada na posição (animada) da aeronave — inclusive sobre parques, rios
 * e áreas sem setor. São a camada principal de comunicação da extensão do
 * ruído; os pontos de setor viram camada secundária.
 *
 * Mesmo modelo ISO 9613-2 de noiseUtils.ts (noiseRadiusM + effectiveAltFt).
 */

import type { Feature, FeatureCollection, Polygon } from 'geojson'
import type { Aircraft } from '../interfaces/aircraft'
import { effectiveAltFt, noiseRadiusM } from './noiseUtils'

// Bandas renderizadas, da mais fraca à mais severa
const BANDS = [60, 70, 80] as const
export type NoiseBand = (typeof BANDS)[number]

// Vértices por anel — 64 é visualmente indistinguível de um círculo
const VERTICES = 64

// Metros por grau de latitude (mesma constante de exposureUtils)
const M_PER_DEG = 111_320

/** Polígono circular de VERTICES vértices centrado em (lat, lon), raio em metros. */
function ringPolygon(lat: number, lon: number, radiusM: number, band: NoiseBand): Feature<Polygon> {
  // cos da latitude da própria aeronave — correção local de longitude
  const cosLat = Math.cos((lat * Math.PI) / 180)
  const coords: [number, number][] = []

  // i % VERTICES fecha o anel repetindo o primeiro vértice exatamente
  for (let i = 0; i <= VERTICES; i++) {
    const theta = ((i % VERTICES) * 2 * Math.PI) / VERTICES
    const dLat = (radiusM * Math.cos(theta)) / M_PER_DEG
    const dLon = (radiusM * Math.sin(theta)) / (M_PER_DEG * cosLat)
    coords.push([lon + dLon, lat + dLat]) // GeoJSON é [lon, lat]
  }

  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [coords] },
    properties: { band },
  }
}

/**
 * Gera os anéis de isólinha (60/70/80 dB) de todas as aeronaves.
 * Bandas maiores (80) vêm por último no array para renderizarem por cima.
 * Altitudes ausentes/baixas usam HELIPAD_ALT_FT via effectiveAltFt.
 */
export function noiseRingsGeoJson(aircrafts: Aircraft[]): FeatureCollection<Polygon> {
  const features: Feature<Polygon>[] = []

  for (const band of BANDS) {
    for (const ac of aircrafts) {
      const radiusM = noiseRadiusM(effectiveAltFt(ac.altitude), band)
      if (radiusM > 0) features.push(ringPolygon(ac.lat, ac.lon, radiusM, band))
    }
  }

  return { type: 'FeatureCollection', features }
}
