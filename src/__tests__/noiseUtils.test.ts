import { describe, it, expect } from 'vitest'
import { metersToPixels, noiseRadiusM, phaseToColor, COLOR_STOPS } from '../utils/noiseUtils'

describe('metersToPixels', () => {
  it('0 metros → 0 pixels em qualquer zoom', () => {
    expect(metersToPixels(0, 10)).toBe(0)
    expect(metersToPixels(0, 14)).toBe(0)
  })

  it('630 m no zoom 10 → ~9.0 px (512px tile size, MapLibre GL JS default)', () => {
    expect(metersToPixels(630, 10)).toBeCloseTo(9.0, 0)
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

// ---------------------------------------------------------------------------
// noiseRadiusM
// ---------------------------------------------------------------------------
//
// Espelha o modelo interno para verificar auto-consistência sem expor constantes.
// Parâmetros: L_REF=90 dB(A) @ 100 m, α=1.9 dB/km (ISO 9613-1, SP 25 °C 75% UR).
// Altitude ADS-B é em pés barométricos MSL; SP ≈ 760 m MSL → subtrai para obter AGL.

function slantLp(slantM: number): number {
  return 90 + 20 * Math.log10(100 / slantM) - 1.9 * (slantM - 100) / 1000
}

function lpAtRadius(altitudeFt: number, radiusM: number): number {
  const aglM  = altitudeFt * 0.3048 - 760
  const slant = Math.sqrt(aglM * aglM + radiusM * radiusM)
  return slantLp(slant)
}

describe('noiseRadiusM', () => {
  describe('retorna 0 para entradas inválidas ou AGL ≤ 0', () => {
    it('altitude zero', () => {
      expect(noiseRadiusM(0, 70)).toBe(0)
    })

    it('altitude negativa', () => {
      expect(noiseRadiusM(-500, 70)).toBe(0)
    })

    it('2000 ft baro → AGL ≈ −150 m (abaixo do terreno de SP)', () => {
      // 2000 × 0.3048 − 760 = −150 m
      expect(noiseRadiusM(2000, 70)).toBe(0)
    })

    it('2493 ft baro ≈ nível do solo SP (AGL ≈ 0 m)', () => {
      // 2493 × 0.3048 − 760 ≈ −0.1 m
      expect(noiseRadiusM(2493, 70)).toBe(0)
    })
  })

  describe('retorna 0 quando helicóptero está alto demais para a isólinha atingir o solo', () => {
    it('5500 ft baro → AGL ≈ 916 m; Lp no solo ≈ 69 dB < 70', () => {
      expect(noiseRadiusM(5500, 70)).toBe(0)
    })

    it('7000 ft baro → AGL ≈ 1374 m; muito acima do alcance de 70 dB', () => {
      expect(noiseRadiusM(7000, 70)).toBe(0)
    })
  })

  describe('auto-consistência física: Lp no raio calculado ≈ targetDb', () => {
    // Com 50 iterações de bisseção, a precisão é ~sub-milimétrica, então
    // exigimos ±0.05 dB (1 casa decimal via toBeCloseTo(..., 1)).

    it('3000 ft baro (AGL ≈ 154 m), alvo 70 dB', () => {
      const r = noiseRadiusM(3000, 70)
      expect(r).toBeGreaterThan(0)
      expect(lpAtRadius(3000, r)).toBeCloseTo(70, 1)
    })

    it('4000 ft baro (AGL ≈ 459 m), alvo 70 dB', () => {
      const r = noiseRadiusM(4000, 70)
      expect(r).toBeGreaterThan(0)
      expect(lpAtRadius(4000, r)).toBeCloseTo(70, 1)
    })

    it('3000 ft baro, alvo 75 dB (isólinha mais próxima)', () => {
      const r = noiseRadiusM(3000, 75)
      expect(r).toBeGreaterThan(0)
      expect(lpAtRadius(3000, r)).toBeCloseTo(75, 1)
    })

    it('3000 ft baro, alvo 65 dB (isólinha mais distante)', () => {
      const r = noiseRadiusM(3000, 65)
      expect(r).toBeGreaterThan(0)
      expect(lpAtRadius(3000, r)).toBeCloseTo(65, 1)
    })
  })

  describe('monotonicidade física', () => {
    it('altitude menor → raio maior (fonte mais perto do solo emite mais ruído no chão)', () => {
      const r3000 = noiseRadiusM(3000, 70)
      const r4000 = noiseRadiusM(4000, 70)
      const r5000 = noiseRadiusM(5000, 70)
      expect(r3000).toBeGreaterThan(r4000)
      expect(r4000).toBeGreaterThan(r5000)
    })

    it('target dB menor → raio maior (isólinha mais fraca fica mais longe)', () => {
      const r65 = noiseRadiusM(3000, 65)
      const r70 = noiseRadiusM(3000, 70)
      const r75 = noiseRadiusM(3000, 75)
      expect(r65).toBeGreaterThan(r70)
      expect(r70).toBeGreaterThan(r75)
    })
  })

  describe('valores de referência numéricos', () => {
    // Verificados analiticamente contra a fórmula ISO 9613-2 com os parâmetros
    // declarados no código. Tolerância ±20 m para absorver arredondamentos.

    it('3000 ft baro, 70 dB → isólinha entre 815 m e 855 m', () => {
      const r = noiseRadiusM(3000, 70)
      expect(r).toBeGreaterThan(815)
      expect(r).toBeLessThan(855)
    })

    it('3000 ft baro, 75 dB → isólinha entre 465 m e 515 m', () => {
      const r = noiseRadiusM(3000, 75)
      expect(r).toBeGreaterThan(465)
      expect(r).toBeLessThan(515)
    })

    it('4000 ft baro, 70 dB → isólinha entre 695 m e 735 m', () => {
      const r = noiseRadiusM(4000, 70)
      expect(r).toBeGreaterThan(695)
      expect(r).toBeLessThan(735)
    })
  })
})
