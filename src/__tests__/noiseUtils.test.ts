import { describe, expect, it } from 'vitest'
import { effectiveAltFt, HELIPAD_ALT_FT, metersToPixels, noiseBandColor, noiseRadiusM } from '../utils/noiseUtils'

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

// ---------------------------------------------------------------------------
// effectiveAltFt
// ---------------------------------------------------------------------------

describe('effectiveAltFt', () => {
  it('sem dado (undefined/null/0) → piso de heliporto', () => {
    expect(effectiveAltFt(undefined)).toBe(HELIPAD_ALT_FT)
    expect(effectiveAltFt(null)).toBe(HELIPAD_ALT_FT)
    expect(effectiveAltFt(0)).toBe(HELIPAD_ALT_FT)
  })

  it('altitude abaixo do piso (inclusive negativa) → piso de heliporto', () => {
    expect(effectiveAltFt(HELIPAD_ALT_FT - 1)).toBe(HELIPAD_ALT_FT)
    expect(effectiveAltFt(-500)).toBe(HELIPAD_ALT_FT)
  })

  it('altitude acima do piso passa sem alteração', () => {
    expect(effectiveAltFt(HELIPAD_ALT_FT + 1)).toBe(HELIPAD_ALT_FT + 1)
    expect(effectiveAltFt(3500)).toBe(3500)
  })
})

// ---------------------------------------------------------------------------
// noiseRadiusM
// ---------------------------------------------------------------------------
//
// Espelha o modelo interno para verificar auto-consistência sem expor constantes.
// Parâmetros: L_REF=86 dB(A) @ 100 m, α=3.5 dB/km (ISO 9613-1, SP 25 °C 70% UR).
// Altitude ADS-B é em pés barométricos MSL; SP ≈ 760 m MSL → subtrai para obter AGL.

function slantLp(slantM: number): number {
  return 86 + 20 * Math.log10(100 / slantM) - (3.5 * (slantM - 100)) / 1000
}

function lpAtRadius(altitudeFt: number, radiusM: number): number {
  const aglM = altitudeFt * 0.3048 - 760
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
    it('5500 ft baro → AGL ≈ 916 m; Lp no solo ≈ 64 dB < 70 (com α=3.5 dB/km)', () => {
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

    it('3000 ft baro, 70 dB → isólinha entre 492 m e 522 m', () => {
      const r = noiseRadiusM(3000, 70)
      expect(r).toBeGreaterThan(492)
      expect(r).toBeLessThan(522)
    })

    it('3000 ft baro, 75 dB → isólinha entre 270 m e 300 m', () => {
      const r = noiseRadiusM(3000, 75)
      expect(r).toBeGreaterThan(270)
      expect(r).toBeLessThan(300)
    })

    it('4000 ft baro, 70 dB → isólinha entre 250 m e 280 m', () => {
      const r = noiseRadiusM(4000, 70)
      expect(r).toBeGreaterThan(250)
      expect(r).toBeLessThan(280)
    })
  })
})

describe('noiseBandColor', () => {
  it('retorna vermelho quando há moradores na banda ≥80 dB', () => {
    expect(noiseBandColor({ maxResidents80: 1, maxResidents70: 500 })).toBe('#FF3D00')
  })

  it('retorna laranja quando só há moradores na banda ≥70 dB (nenhum em ≥80 dB)', () => {
    expect(noiseBandColor({ maxResidents80: 0, maxResidents70: 200 })).toBe('#FF9800')
  })

  it('retorna amarelo quando não há moradores em nenhuma das bandas', () => {
    expect(noiseBandColor({ maxResidents80: 0, maxResidents70: 0 })).toBe('#FFEB3B')
  })

  it('banda ≥80 dB tem precedência sobre ≥70 dB', () => {
    expect(noiseBandColor({ maxResidents80: 50, maxResidents70: 0 })).toBe('#FF3D00')
  })
})

