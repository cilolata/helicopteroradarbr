import { describe, it, expect } from 'vitest'
import { computeTrackRefs, computeTip } from '../utils/trackTip'
import type { Point } from '../utils/trackTip'
import { lerpPoint } from '../utils/format'

/**
 * TrackLayer anima a ponta da rota em sincronia com o AircraftMarker para que
 * o helicóptero esteja sempre na frente do seu próprio rastro.
 *
 * Como o componente usa MapLibre internamente (não testável em jsdom), testamos
 * as funções puras reais que ele compõe — computeTrackRefs e computeTip de
 * utils/trackTip.ts — o mesmo padrão usado em AircraftMarker.test.tsx.
 */

const POLL_MS = 5000

describe('computeTrackRefs — extração de stablePath e refs de lerp', () => {
  it('stablePath tem todos os pontos exceto o último', () => {
    const path: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
      [-23.57, -46.65],
    ]
    const { stable } = computeTrackRefs(path)
    expect(stable).toHaveLength(2)
    expect(stable[stable.length - 1]).toEqual([-23.56, -46.64])
  })

  it('from = penúltimo, to = último', () => {
    const path: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
    ]
    const { from, to } = computeTrackRefs(path)
    expect(from).toEqual([-23.55, -46.63])
    expect(to).toEqual([-23.56, -46.64])
  })

  it('path com 2000 pontos: stable tem 1999', () => {
    const path: Point[] = Array.from({ length: 2000 }, (_, i) => [-23.55 - i * 0.0001, -46.63 - i * 0.0001])
    const { stable } = computeTrackRefs(path)
    expect(stable).toHaveLength(1999)
  })

  it('path com menos de 2 pontos: refs limpas', () => {
    expect(computeTrackRefs([])).toEqual({ stable: [], from: null, to: null })
    expect(computeTrackRefs([[-23.55, -46.63]])).toEqual({ stable: [], from: null, to: null })
  })
})

describe('computeTrackRefs — sincronia com a posição animada do ícone', () => {
  it('animatedFrom substitui o penúltimo ponto do servidor como origem', () => {
    // Poll chegou no meio do lerp anterior: o ícone está em animatedFrom,
    // não no penúltimo ponto do servidor.
    const path: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
      [-23.57, -46.65],
    ]
    const animatedFrom: Point = [-23.565, -46.645]

    const { from, to } = computeTrackRefs(path, animatedFrom)
    expect(from).toEqual(animatedFrom) // ponta parte de onde o ícone está
    expect(to).toEqual([-23.57, -46.65]) // e chega no novo ponto do servidor
  })

  it('sem animatedFrom, cai no comportamento clássico (penúltimo ponto)', () => {
    const path: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
    ]
    const { from } = computeTrackRefs(path, undefined)
    expect(from).toEqual([-23.55, -46.63])
  })

  it('path curto continua retornando refs limpas mesmo com animatedFrom', () => {
    expect(computeTrackRefs([[-23.55, -46.63]], [-23.56, -46.64])).toEqual({ stable: [], from: null, to: null })
  })

  it('ponta e ícone convergem para o mesmo destino no mesmo instante', () => {
    // Marcador lerpa de animatedFrom → to; a ponta também. Em qualquer t,
    // ambos ocupam o mesmo ponto — é o invariante de sincronia visual.
    const animatedFrom: Point = [-23.565, -46.645]
    const to: Point = [-23.57, -46.65]
    const path: Point[] = [[-23.55, -46.63], [-23.56, -46.64], to]
    const { from } = computeTrackRefs(path, animatedFrom)

    for (const elapsed of [0, 1000, 2500, 4000, POLL_MS]) {
      const t = Math.min(elapsed / POLL_MS, 1)
      const iconPos = lerpPoint(animatedFrom, to, t) // AircraftMarker
      const tipPos = computeTip(from!, to, elapsed, POLL_MS) // TrackLayer
      expect(tipPos).toEqual(iconPos)
    }
  })
})

describe('computeTip — lerp da ponta da rota', () => {
  const from: Point = [-23.55, -46.63]
  const to: Point = [-23.56, -46.64]

  it('t=0 → ponta igual a from (início do intervalo)', () => {
    expect(computeTip(from, to, 0, POLL_MS)).toEqual(from)
  })

  it('t=1 → ponta igual a to (fim do intervalo)', () => {
    expect(computeTip(from, to, POLL_MS, POLL_MS)).toEqual(to)
  })

  it('t=0.5 → ponta no meio do caminho', () => {
    const [lat, lon] = computeTip([-23.55, -46.63], [-23.57, -46.65], POLL_MS * 0.5, POLL_MS)
    expect(lat).toBeCloseTo(-23.56, 5)
    expect(lon).toBeCloseTo(-46.64, 5)
  })

  it('elapsed > POLL_MS: t é limitado a 1 (não ultrapassa o destino)', () => {
    expect(computeTip(from, to, POLL_MS * 2, POLL_MS)).toEqual(to)
  })

  it('elapsed negativo não extrapola para trás além de from', () => {
    // RAF timestamps nunca regridem, mas a função não deve explodir se regredirem.
    const [lat, lon] = computeTip(from, to, -100, POLL_MS)
    expect(Number.isFinite(lat)).toBe(true)
    expect(Number.isFinite(lon)).toBe(true)
  })
})

describe('continuidade entre polls', () => {
  it('o to do poll N vira o from do poll N+1 (sem posição animada)', () => {
    const path1: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
    ]
    const path2: Point[] = [...path1, [-23.57, -46.65]]

    const { to: to1 } = computeTrackRefs(path1)
    const { from: from2 } = computeTrackRefs(path2)

    expect(from2).toEqual(to1)
  })

  it('com lerp interrompido, o from do poll N+1 é a posição animada (não o to do poll N)', () => {
    const path1: Point[] = [
      [-23.55, -46.63],
      [-23.56, -46.64],
    ]
    const path2: Point[] = [...path1, [-23.57, -46.65]]

    // Ícone congelado na metade do trajeto do poll N
    const midFlight = lerpPoint([-23.55, -46.63], [-23.56, -46.64], 0.5)
    const { from: from2 } = computeTrackRefs(path2, midFlight)

    expect(from2).toEqual(midFlight)
    expect(from2).not.toEqual(computeTrackRefs(path1).to)
  })
})
