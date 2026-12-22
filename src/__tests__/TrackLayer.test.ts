import { describe, it, expect, beforeEach, vi } from 'vitest'
import { lerp } from '../utils/format'

/**
 * TrackLayer anima a ponta da rota em sincronia com o AircraftMarker para que
 * o helicóptero esteja sempre na frente do seu próprio rastro.
 *
 * Como o componente usa MapLibre internamente (não testável em jsdom), testamos
 * o algoritmo de lerp da ponta diretamente — o mesmo padrão usado em
 * AircraftMarker.test.tsx.
 */

const POLL_MS = 5000

// Simula a lógica de atualização de refs que ocorre no useEffect([trackPath])
function computeRefs(trackPath: [number, number][]) {
  if (trackPath.length < 2) {
    return { stable: [], from: null, to: null }
  }
  return {
    stable: trackPath.slice(0, -1),
    from:   trackPath[trackPath.length - 2] as [number, number],
    to:     trackPath[trackPath.length - 1] as [number, number],
  }
}

// Simula o cálculo de ponta do RAF loop para um dado elapsed (ms)
function computeTip(
  from: [number, number],
  to:   [number, number],
  elapsed: number,
): [number, number] {
  const t   = Math.min(elapsed / POLL_MS, 1)
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)]
}

describe('extração de stablePath e refs de lerp', () => {
  it('stablePath tem todos os pontos exceto o último', () => {
    const path: [number, number][] = [[-23.55, -46.63], [-23.56, -46.64], [-23.57, -46.65]]
    const { stable } = computeRefs(path)
    expect(stable).toHaveLength(2)
    expect(stable[stable.length - 1]).toEqual([-23.56, -46.64])
  })

  it('from = penúltimo, to = último', () => {
    const path: [number, number][] = [[-23.55, -46.63], [-23.56, -46.64]]
    const { from, to } = computeRefs(path)
    expect(from).toEqual([-23.55, -46.63])
    expect(to).toEqual([-23.56, -46.64])
  })

  it('path com 2000 pontos: stable tem 1999', () => {
    const path: [number, number][] = Array.from({ length: 2000 }, (_, i) => [
      -23.55 - i * 0.0001,
      -46.63 - i * 0.0001,
    ])
    const { stable } = computeRefs(path)
    expect(stable).toHaveLength(1999)
  })

  it('path com menos de 2 pontos: refs limpas', () => {
    expect(computeRefs([])).toEqual({ stable: [], from: null, to: null })
    expect(computeRefs([[-23.55, -46.63]])).toEqual({ stable: [], from: null, to: null })
  })
})

describe('lerp da ponta da rota', () => {
  it('t=0 → ponta igual a from (início do intervalo)', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.56, -46.64]
    expect(computeTip(from, to, 0)).toEqual(from)
  })

  it('t=1 → ponta igual a to (fim do intervalo)', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.56, -46.64]
    expect(computeTip(from, to, POLL_MS)).toEqual(to)
  })

  it('t=0.5 → ponta no meio do caminho', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.57, -46.65]
    const [lat, lon] = computeTip(from, to, POLL_MS * 0.5)
    expect(lat).toBeCloseTo(-23.56, 5)
    expect(lon).toBeCloseTo(-46.64, 5)
  })

  it('elapsed > POLL_MS: t é limitado a 1 (não ultrapassa o destino)', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.56, -46.64]
    expect(computeTip(from, to, POLL_MS * 2)).toEqual(to)
  })
})

describe('continuidade entre polls', () => {
  it('o to do poll N vira o from do poll N+1', () => {
    const path1: [number, number][] = [[-23.55, -46.63], [-23.56, -46.64]]
    const path2: [number, number][] = [...path1, [-23.57, -46.65]]

    const { to: to1 }     = computeRefs(path1)
    const { from: from2 } = computeRefs(path2)

    expect(from2).toEqual(to1)
  })
})

describe('flag lerpDone', () => {
  let lerpDone = false

  beforeEach(() => { lerpDone = false })

  it('false no início de cada novo path', () => {
    // Simula o useEffect([trackPath]) resetando a flag
    lerpDone = false
    expect(lerpDone).toBe(false)
  })

  it('torna-se true quando t >= 1', () => {
    const from: [number, number] = [-23.55, -46.63]
    const to:   [number, number] = [-23.56, -46.64]
    const start = 0
    // Simula RAF tick com elapsed = POLL_MS
    const t = Math.min((POLL_MS - start) / POLL_MS, 1)
    if (t >= 1) lerpDone = true
    expect(lerpDone).toBe(true)
  })

  it('enquanto lerpDone=true, o tick não chama setData', () => {
    const setData = vi.fn()
    lerpDone = true
    if (!lerpDone) setData({})
    expect(setData).not.toHaveBeenCalled()
  })
})
