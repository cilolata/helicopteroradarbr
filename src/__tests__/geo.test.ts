import { describe, it, expect } from 'vitest'
import { isInsideSP } from '../utils/geo'

describe('isInsideSP — ray-casting no polígono do município de SP', () => {
  it('Paulista (centro de SP) é dentro', () => {
    expect(isInsideSP(-23.5614, -46.6560)).toBe(true)
  })

  it('Aeroporto de Congonhas (sul de SP) é dentro', () => {
    expect(isInsideSP(-23.6265, -46.6567)).toBe(true)
  })

  it('Aeroporto de Guarulhos é fora', () => {
    expect(isInsideSP(-23.4356, -46.4731)).toBe(false)
  })

  it('Aeroporto de Campinas (Viracopos) é fora', () => {
    expect(isInsideSP(-23.0074, -47.1345)).toBe(false)
  })

  it('Centro de Osasco é fora', () => {
    expect(isInsideSP(-23.5329, -46.7916)).toBe(false)
  })

  it('Rio de Janeiro é fora', () => {
    expect(isInsideSP(-22.9068, -43.1729)).toBe(false)
  })

  it('Coordenada nula/extrema (0, 0) é fora', () => {
    expect(isInsideSP(0, 0)).toBe(false)
  })

  it('Exatamente no limite sul do bounding box é fora (guard rápido)', () => {
    // -24.01 é o limite exato, qualquer coisa <= fica rejeitada pelo bbox guard
    expect(isInsideSP(-24.02, -46.6)).toBe(false)
  })

  it('Exatamente no limite norte do bounding box é fora (guard rápido)', () => {
    expect(isInsideSP(-23.35, -46.6)).toBe(false)
  })
})
