import { describe, expect, it } from 'vitest'
import { fmt, fmtPop, lerp, lerpPoint, modelName } from '../utils/format'

describe('lerp', () => {
  it('retorna o valor inicial em t=0', () => {
    expect(lerp(10, 20, 0)).toBe(10)
  })

  it('retorna o valor final em t=1', () => {
    expect(lerp(10, 20, 1)).toBe(20)
  })

  it('retorna o ponto médio em t=0.5', () => {
    expect(lerp(0, 100, 0.5)).toBe(50)
  })

  it('interpola cordenadas de latitude corretamente', () => {
    const from = -23.55
    const to = -23.6
    expect(lerp(from, to, 0.5)).toBeCloseTo(-23.575, 5)
  })

  it('funciona com valores negativos em ambas as direções', () => {
    expect(lerp(-100, 100, 0.5)).toBe(0)
  })
})

describe('lerpPoint', () => {
  const from: [number, number] = [-23.55, -46.63]
  const to: [number, number] = [-23.57, -46.65]

  it('t=0 → from, t=1 → to', () => {
    expect(lerpPoint(from, to, 0)).toEqual(from)
    expect(lerpPoint(from, to, 1)).toEqual(to)
  })

  it('interpola lat e lon de forma independente', () => {
    const [lat, lon] = lerpPoint(from, to, 0.5)
    expect(lat).toBeCloseTo(-23.56, 5)
    expect(lon).toBeCloseTo(-46.64, 5)
  })

  it('é consistente com lerp componente a componente', () => {
    const t = 0.37
    expect(lerpPoint(from, to, t)).toEqual([lerp(from[0], to[0], t), lerp(from[1], to[1], t)])
  })
})

describe('fmtPop', () => {
  it('retorna "0" para zero', () => {
    expect(fmtPop(0)).toBe('0')
  })

  it('retorna número direto abaixo de 1 000', () => {
    expect(fmtPop(999)).toBe('999')
    expect(fmtPop(1)).toBe('1')
  })

  it('formata milhares com "mil" arredondado', () => {
    expect(fmtPop(1_000)).toBe('1 mil')
    expect(fmtPop(1_500)).toBe('2 mil')
    expect(fmtPop(12_345)).toBe('12 mil')
    expect(fmtPop(999_999)).toBe('1000 mil')
  })

  it('formata milhões com uma casa decimal e "M"', () => {
    expect(fmtPop(1_000_000)).toBe('1.0 M')
    expect(fmtPop(1_500_000)).toBe('1.5 M')
    expect(fmtPop(12_300_000)).toBe('12.3 M')
  })
})

describe('modelName', () => {
  it('retorna o nome completo para código ICAO conhecido', () => {
    expect(modelName('A139')).toBe('AgustaWestland AW139')
    expect(modelName('B06')).toBe('Bell 206')
    expect(modelName('EC35')).toBe('Airbus H135')
  })

  it('é case-insensitive', () => {
    expect(modelName('a139')).toBe('AgustaWestland AW139')
    expect(modelName('ec35')).toBe('Airbus H135')
  })

  it('retorna o próprio código para modelos desconhecidos', () => {
    expect(modelName('XYZ99')).toBe('XYZ99')
    expect(modelName('')).toBe('')
  })
})

describe('fmt', () => {
  it('formata valor com unidade', () => {
    expect(fmt(1200, 'ft')).toBe('1200 ft')
  })

  it('retorna "—" para null', () => {
    expect(fmt(null, 'ft')).toBe('—')
  })

  it('retorna "—" para 0 (falsy mas válido)', () => {
    // 0 é um valor válido, não deve virar "—"
    expect(fmt(0, 'kt')).toBe('0 kt')
  })
})
