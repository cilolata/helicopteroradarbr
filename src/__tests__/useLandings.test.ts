import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useLandings } from '../hooks/useLandings'
import { useHelipadUiStore } from '../stores/helipadUiStore'
import type { Helipad } from '../types/helipad'
import type { Aircraft } from '../types/aircraft'

// ─── fixtures ─────────────────────────────────────────────────────────────────

function makeHelipad(lat: number, lon: number, name = 'HP'): Helipad {
  return {
    name,
    lat,
    lon,
    address: '',
    landings: 0,
    ctlu: {
      status: 'Não encontrado',
      referencia: null,
      ciclo_diurno: null,
      ciclo_vespertino: null,
      link: '',
      processo: '',
    },
    eiv: { status: 'Não encontrada', ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '', parecer: '' },
  }
}

function makeAircraft(icao: string, lat: number, lon: number, altitude: number | null = 100): Aircraft {
  return {
    icao_hex: icao,
    callsign: icao,
    owner: null,
    model: null,
    operator: null,
    altitude,
    ground_speed: 0,
    track: 0,
    vert_rate: 0,
    lat,
    lon,
    on_ground: 0,
    captured_at: new Date().toISOString(),
    type: 'helicopter',
  }
}

// Hospital Einstein — helipad e aeronave no mesmo ponto
const HP_LAT = -23.5989
const HP_LON = -46.7196

beforeEach(() => {
  useHelipadUiStore.setState({ landingCounts: [], visibleIndices: new Set() })
})

// ─── detecção básica ──────────────────────────────────────────────────────────

describe('useLandings — detecção de pousada', () => {
  it('conta aeronave que está dentro do raio (350 m)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON) // 0 m do heliponto

    renderHook(() => useLandings([helipad], [aircraft]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(1)
  })

  it('não conta aeronave fora do raio (>350 m)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    // Sírio-Libanês: ~6.7 km do Einstein
    const aircraft = makeAircraft('BBB', -23.5567, -46.6611)

    renderHook(() => useLandings([helipad], [aircraft]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(0)
  })

  it('não conta a mesma aeronave duas vezes (deduplicação por icao_hex)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON)

    const { rerender } = renderHook(({ acs }) => useLandings([helipad], acs), { initialProps: { acs: [aircraft] } })

    // segundo poll com mesma aeronave
    rerender({ acs: [aircraft] })
    rerender({ acs: [aircraft] })

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(1)
  })

  it('conta aeronaves diferentes separadamente no mesmo heliponto', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    const ac1 = makeAircraft('AAA', HP_LAT, HP_LON)
    const ac2 = makeAircraft('BBB', HP_LAT, HP_LON)

    renderHook(() => useLandings([helipad], [ac1, ac2]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(2)
  })
})

// ─── filtro de altitude ───────────────────────────────────────────────────────

describe('useLandings — filtro de altitude (MAX_ALT_M = 300 m)', () => {
  it('não conta aeronave acima de 300 m (984 ft ≈ 300 m)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    // 1000 ft × 0.3048 = 304.8 m > 300 m
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON, 1000)

    renderHook(() => useLandings([helipad], [aircraft]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(0)
  })

  it('conta aeronave exatamente abaixo do limite (983 ft ≈ 299.6 m)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    // 983 ft × 0.3048 = 299.6 m < 300 m → deve contar
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON, 983)

    renderHook(() => useLandings([helipad], [aircraft]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(1)
  })

  it('conta aeronave com altitude null (sem informação de altitude)', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON, null)

    renderHook(() => useLandings([helipad], [aircraft]))

    // altitude null → altM null → condição altM > MAX_ALT_M é false → conta
    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(1)
  })
})

// ─── múltiplos helipontos ─────────────────────────────────────────────────────

describe('useLandings — múltiplos helipontos', () => {
  it('incrementa somente o heliponto correto', () => {
    const hp0 = makeHelipad(HP_LAT, HP_LON, 'HP0') // Einstein
    const hp1 = makeHelipad(-23.5567, -46.6611, 'HP1') // Sírio
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON) // perto do Einstein

    renderHook(() => useLandings([hp0, hp1], [aircraft]))

    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(1) // HP0 (Einstein)
    expect(useHelipadUiStore.getState().landingCounts[1]).toBe(0) // HP1 (Sírio)
  })

  it('inicializa contadores com 0 para todos os helipontos', () => {
    const hp0 = makeHelipad(HP_LAT, HP_LON)
    const hp1 = makeHelipad(-23.5567, -46.6611)
    const hp2 = makeHelipad(-23.57, -46.65)

    renderHook(() => useLandings([hp0, hp1, hp2], []))

    expect(useHelipadUiStore.getState().landingCounts).toEqual([0, 0, 0])
  })
})

// ─── edge cases ───────────────────────────────────────────────────────────────

describe('useLandings — casos extremos', () => {
  it('lista de helipontos vazia → não chama setLandingCounts', () => {
    const aircraft = makeAircraft('AAA', HP_LAT, HP_LON)
    renderHook(() => useLandings([], [aircraft]))
    // landingCounts permanece no estado inicial vazio
    expect(useHelipadUiStore.getState().landingCounts).toHaveLength(0)
  })

  it('lista de aeronaves vazia → contadores permanecem 0', () => {
    const helipad = makeHelipad(HP_LAT, HP_LON)
    renderHook(() => useLandings([helipad], []))
    expect(useHelipadUiStore.getState().landingCounts[0]).toBe(0)
  })
})
