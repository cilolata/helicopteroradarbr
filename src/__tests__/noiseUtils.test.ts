import { describe, it, expect } from 'vitest'
import { metersToPixels, phaseToColor, COLOR_STOPS } from '../utils/noiseUtils'

describe('metersToPixels', () => {
  it('0 metros → 0 pixels em qualquer zoom', () => {
    expect(metersToPixels(0, 10)).toBe(0)
    expect(metersToPixels(0, 14)).toBe(0)
  })

  it('630 m no zoom 10 → ~4.5 px (escala do comentário original)', () => {
    expect(metersToPixels(630, 10)).toBeCloseTo(4.5, 0)
  })

  it('dobra a cada nível de zoom (escala exponencial base 2)', () => {
    const r10 = metersToPixels(100, 10)
    const r11 = metersToPixels(100, 11)
    expect(r11).toBeCloseTo(r10 * 2, 8)
  })

  it('é proporcional à distância em metros', () => {
    const r100 = metersToPixels(100, 12)
    const r200 = metersToPixels(200, 12)
    expect(r200).toBeCloseTo(r100 * 2, 8)
  })
})

describe('phaseToColor', () => {
  it('phase=0 → cor vermelha do primeiro stop', () => {
    const [r, g, b] = COLOR_STOPS[0].rgb
    expect(phaseToColor(0)).toBe(`rgb(${r},${g},${b})`)
  })

  it('phase=1 → cor amarela do último stop', () => {
    const [r, g, b] = COLOR_STOPS[COLOR_STOPS.length - 1].rgb
    expect(phaseToColor(1)).toBe(`rgb(${r},${g},${b})`)
  })

  it('no ponto exato de um stop intermediário retorna aquela cor', () => {
    const stop = COLOR_STOPS[1]
    const [r, g, b] = stop.rgb
    expect(phaseToColor(stop.t)).toBe(`rgb(${r},${g},${b})`)
  })

  it('interpola linearmente entre stops adjacentes', () => {
    // Ponto médio entre stop[0] (t=0) e stop[1] (t=0.33)
    const mid   = (COLOR_STOPS[0].t + COLOR_STOPS[1].t) / 2
    const color = phaseToColor(mid)

    const [r0, g0, b0] = COLOR_STOPS[0].rgb
    const [r1, g1, b1] = COLOR_STOPS[1].rgb
    const expectedR = Math.round((r0 + r1) / 2)
    const expectedG = Math.round((g0 + g1) / 2)
    const expectedB = Math.round((b0 + b1) / 2)

    expect(color).toBe(`rgb(${expectedR},${expectedG},${expectedB})`)
  })

  it('retorna string rgb() para qualquer phase [0, 1]', () => {
    for (const phase of [0, 0.1, 0.25, 0.5, 0.75, 0.99, 1]) {
      expect(phaseToColor(phase)).toMatch(/^rgb\(\d+,\d+,\d+\)$/)
    }
  })
})
