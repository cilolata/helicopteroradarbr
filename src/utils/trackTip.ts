import { lerpPoint } from './format'

/**
 * Lógica pura da ponta animada do rastro (TrackLayer).
 *
 * O rastro é dividido em corpo estável (todos os pontos menos o último) e um
 * segmento de ponta que anima do ponto anterior até o último ponto do poll —
 * assim o helicóptero está sempre na frente do próprio rastro.
 */

export type Point = [number, number]

export interface TrackRefs {
  stable: Point[]
  from:   Point | null
  to:     Point | null
}

/**
 * Divide o path em corpo estável + segmento de ponta.
 *
 * `animatedFrom` é a posição *na tela* vinda do registro de posições animadas
 * (utils/animatedPositions.ts). Quando presente, substitui o penúltimo ponto
 * do servidor como origem do lerp — a ponta parte exatamente de onde o ícone
 * está desenhado, mesmo quando um poll chega no meio da animação anterior.
 * Sem ela, a ponta saltaria para trás do helicóptero a cada poll adiantado.
 */
export function computeTrackRefs(path: Point[], animatedFrom?: Point): TrackRefs {
  if (path.length < 2) return { stable: [], from: null, to: null }
  return {
    stable: path.slice(0, -1),
    from:   animatedFrom ?? path[path.length - 2],
    to:     path[path.length - 1],
  }
}

/** Posição da ponta em `elapsed` ms de um ciclo de `pollMs` (t limitado a 1). */
export function computeTip(from: Point, to: Point, elapsed: number, pollMs: number): Point {
  return lerpPoint(from, to, Math.min(elapsed / pollMs, 1))
}
