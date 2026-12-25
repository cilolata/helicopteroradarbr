/**
 * Testes para useTrackPath — cobrindo os seguintes comportamentos críticos:
 *
 * 1. Trail limpo ao trocar aeronave (stale path contamination)
 * 2. Race condition: troca rápida cancela fetch anterior
 * 3. loadRoute não verifica r.ok (bug latente)
 * 4. Posição appended somente à rota correta
 * 5. Deduplicação de posições idênticas
 * 6. Cap de 2000 pontos
 * 7. Limpeza do trail ao deselecionar
 */

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTrackPath } from '../hooks/useTrackPath'
import type { Aircraft } from '../interfaces/aircraft'

// ─── helpers ────────────────────────────────────────────────────────────────

function makeAircraft(overrides: Partial<Aircraft> & { icao_hex: string }): Aircraft {
  return {
    callsign: null,
    owner: null,
    model: null,
    operator: null,
    altitude: 500,
    ground_speed: 80,
    track: 0,
    vert_rate: 0,
    on_ground: 0,
    captured_at: new Date().toISOString(),
    type: 'helicopter',
    lat: -23.55,
    lon: -46.63,
    ...overrides,
  }
}

function routePayload(points: { lat: number; lon: number }[]) {
  return { ok: true, status: 200, json: async () => points }
}

function errorPayload(status = 500) {
  return { ok: false, status, json: async () => ({ error: 'Server Error' }) }
}

// ─── setup ──────────────────────────────────────────────────────────────────

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

// ─── testes ─────────────────────────────────────────────────────────────────

describe('useTrackPath — carregamento da rota histórica', () => {
  it('popula o trail com a rota retornada pelo backend', async () => {
    const route = [
      { lat: -23.54, lon: -46.62 },
      { lat: -23.55, lon: -46.63 },
    ]
    fetchMock.mockResolvedValueOnce(routePayload(route))

    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.55, lon: -46.63 })
    const { result } = renderHook(() => useTrackPath([ac], 'AAA111'))

    await waitFor(() => expect(result.current).toHaveLength(2))
    expect(result.current[0]).toEqual([-23.54, -46.62])
    expect(result.current[1]).toEqual([-23.55, -46.63])
  })

  it('busca a rota via URL correta do ICAO', async () => {
    fetchMock.mockResolvedValueOnce(routePayload([]))
    const ac = makeAircraft({ icao_hex: 'E48832' })
    renderHook(() => useTrackPath([ac], 'E48832'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const url: string = fetchMock.mock.calls[0][0]
    expect(url).toContain('/aircrafts/E48832/route')
  })

  it('não faz fetch quando trackedIcao é null', () => {
    const ac = makeAircraft({ icao_hex: 'AAA111' })
    renderHook(() => useTrackPath([ac], null))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('retorna trail vazio quando trackedIcao é null', () => {
    const ac = makeAircraft({ icao_hex: 'AAA111' })
    const { result } = renderHook(() => useTrackPath([ac], null))
    expect(result.current).toEqual([])
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — BUG: trail contaminado ao trocar aeronave', () => {
  /**
   * BUG: ao trocar de AAA para BBB, o segundo useEffect (append de posição ao vivo)
   * dispara antes do fetch da rota de BBB concluir. Como o path ainda contém a rota
   * de AAA, a posição atual de BBB é APPENDADA ao trail de AAA.
   * Comportamento esperado: o trail deve ser limpo imediatamente ao trocar de ICAO.
   */
  it('limpa a rota de AAA imediatamente ao selecionar BBB (sem contaminar o trail)', async () => {
    const routeAAA = [
      { lat: -23.5, lon: -46.6 },
      { lat: -23.51, lon: -46.61 },
    ]
    const routeBBB = [
      { lat: -23.6, lon: -46.7 },
      { lat: -23.61, lon: -46.71 },
    ]

    fetchMock.mockResolvedValueOnce(routePayload(routeAAA)).mockResolvedValueOnce(routePayload(routeBBB))

    const acAAA = makeAircraft({ icao_hex: 'AAA111', lat: -23.51, lon: -46.61 })
    const acBBB = makeAircraft({ icao_hex: 'BBB222', lat: -23.6, lon: -46.7 })

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [acAAA, acBBB], icao: 'AAA111' } },
    )

    // aguarda rota de AAA carregar
    await waitFor(() => expect(result.current).toHaveLength(2))
    expect(result.current).toEqual([
      [-23.5, -46.6],
      [-23.51, -46.61],
    ])

    // troca para BBB — rota de BBB ainda não resolveu
    fetchMock.mockImplementationOnce(() => new Promise(() => {})) // BBB route pende

    act(() => {
      rerender({ acs: [acAAA, acBBB], icao: 'BBB222' })
    })

    // ✅ CORRETO pós-fix: a rota histórica de AAA foi limpa.
    // O trail pode conter no máximo a posição ao vivo atual de BBB (append do segundo effect),
    // mas NÃO deve conter nenhum ponto da rota de AAA.
    const hasAAAPoints = result.current.some(([lat]) => lat === -23.5 || lat === -23.51)
    expect(hasAAAPoints).toBe(false)
    // Sem rota carregada, trail tem no máximo a posição atual de BBB (1 ponto)
    expect(result.current.length).toBeLessThanOrEqual(1)
  })

  it('não deve ter posição de BBB appendada à rota de AAA durante a transição', async () => {
    const routeAAA = [
      { lat: -23.5, lon: -46.6 },
      { lat: -23.51, lon: -46.61 },
    ]

    fetchMock.mockResolvedValueOnce(routePayload(routeAAA))

    const acAAA = makeAircraft({ icao_hex: 'AAA111', lat: -23.51, lon: -46.61 })
    const acBBB = makeAircraft({ icao_hex: 'BBB222', lat: -23.6, lon: -46.7 })

    // BBB fetch nunca resolve (simula latência alta)
    fetchMock.mockImplementation(() => new Promise(() => {}))

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [acAAA, acBBB], icao: 'AAA111' } },
    )

    // aguarda rota de AAA
    await waitFor(() => expect(result.current).toHaveLength(2))

    // troca para BBB
    act(() => {
      rerender({ acs: [acAAA, acBBB], icao: 'BBB222' })
    })

    // ⚠️ BUG: o trail não deveria conter nenhum ponto de AAA nem a posição appended de BBB
    // posição de BBB (-23.60, -46.70) NÃO deve aparecer junto com pontos de AAA
    const hasAAAPoints = result.current.some(([lat]) => lat === -23.5 || lat === -23.51)
    expect(hasAAAPoints).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — BUG: race condition ao trocar ICAO rapidamente', () => {
  /**
   * BUG: ao trocar de AAA para BBB rapidamente, o cleanup seta cancelledRef = true
   * mas o novo effect imediatamente seta cancelledRef = false.
   * Se o fetch de AAA já tinha os dados (micro-task queue), ele pode chamar
   * setPath com a rota de AAA enquanto BBB está selecionado.
   */
  it('não deve aplicar rota de AAA quando BBB já está selecionado', async () => {
    const routeAAA = [{ lat: -23.4, lon: -46.5 }]
    const routeBBB = [
      { lat: -23.6, lon: -46.7 },
      { lat: -23.61, lon: -46.71 },
    ]

    let resolveAAA!: (v: any) => void
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((res) => {
            resolveAAA = res
          }),
      )
      .mockResolvedValueOnce(routePayload(routeBBB))

    const acAAA = makeAircraft({ icao_hex: 'AAA111', lat: -23.4, lon: -46.5 })
    const acBBB = makeAircraft({ icao_hex: 'BBB222', lat: -23.6, lon: -46.7 })

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [acAAA, acBBB], icao: 'AAA111' } },
    )

    // troca para BBB antes de AAA resolver
    act(() => {
      rerender({ acs: [acAAA, acBBB], icao: 'BBB222' })
    })

    // aguarda BBB carregar (histórico 2 pontos + posição live imediata = ≥ 2)
    await waitFor(() => expect(result.current.length).toBeGreaterThanOrEqual(2))

    // agora AAA resolve — não deve sobrescrever o trail de BBB
    act(() => {
      resolveAAA(routePayload(routeAAA))
    })

    await new Promise((r) => setTimeout(r, 50)) // micro-tasks

    // trail deve conter apenas pontos de BBB (nenhum de AAA lat=-23.40)
    const hasAAAPoints = result.current.some(([lat]) => lat === -23.4)
    expect(hasAAAPoints).toBe(false)
    expect(result.current.length).toBeGreaterThanOrEqual(2)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — BUG: loadRoute não verifica r.ok', () => {
  /**
   * Se o backend retorna 404/500, r.ok = false.
   * O código atual não checa r.ok antes de chamar r.json().
   * Se r.json() retorna um objeto (não array), data.map() lança TypeError.
   * O catch trata isso e seta path = [], mas é uma falha silenciosa.
   * O comportamento correto seria verificar r.ok explicitamente.
   */
  it('não aplica pontos da resposta de erro quando backend retorna 404', async () => {
    // ✅ pós-fix: r.ok é verificado → throw antes de r.json() → catch limpa o trail.
    // O trail pode conter a posição ao vivo atual (append do segundo effect),
    // mas NÃO deve ter dados provenientes do corpo de erro.
    fetchMock.mockResolvedValueOnce(errorPayload(404))
    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.55, lon: -46.63 })
    const acList = [ac]
    const { result } = renderHook(() => useTrackPath(acList, 'AAA111'))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    await new Promise((r) => setTimeout(r, 50))

    // Trail contém no máximo a posição atual ao vivo (1 ponto válido)
    expect(result.current.length).toBeLessThanOrEqual(1)
    result.current.forEach(([lat, lon]) => {
      expect(typeof lat).toBe('number')
      expect(typeof lon).toBe('number')
    })
  })

  it('não aplica pontos da resposta de erro quando backend retorna 500', async () => {
    fetchMock.mockResolvedValueOnce(errorPayload(500))
    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.55, lon: -46.63 })
    const { result } = renderHook(() => useTrackPath([ac], 'AAA111'))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    await new Promise((r) => setTimeout(r, 50))

    expect(result.current.length).toBeLessThanOrEqual(1)
    result.current.forEach(([lat, lon]) => {
      expect(typeof lat).toBe('number')
      expect(typeof lon).toBe('number')
    })
  })

  it('não adiciona pontos com lat/lon undefined quando resposta não é array', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Aircraft not found' }),
    })
    const ac = makeAircraft({ icao_hex: 'AAA111' })
    const { result } = renderHook(() => useTrackPath([ac], 'AAA111'))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    await new Promise((r) => setTimeout(r, 50))

    // Nenhum ponto deve ter lat/lon undefined — a posição ao vivo pode aparecer mas deve ser válida
    const hasUndefined = result.current.some(([lat, lon]) => lat === undefined || lon === undefined)
    expect(hasUndefined).toBe(false)
    expect(result.current.length).toBeLessThanOrEqual(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — append de posições ao vivo', () => {
  it('appenda posição atual após a rota histórica carregar', async () => {
    const route = [
      { lat: -23.5, lon: -46.6 },
      { lat: -23.52, lon: -46.62 },
    ]
    fetchMock.mockResolvedValueOnce(routePayload(route))

    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.52, lon: -46.62 })
    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await waitFor(() => expect(result.current).toHaveLength(2))

    // simula novo poll com posição atualizada
    const updatedAc = { ...ac, lat: -23.55, lon: -46.65 }
    act(() => {
      rerender({ acs: [updatedAc], icao: 'AAA111' })
    })

    expect(result.current).toHaveLength(3)
    expect(result.current[2]).toEqual([-23.55, -46.65])
  })

  it('não duplica posição idêntica ao poll', async () => {
    fetchMock.mockResolvedValueOnce(routePayload([{ lat: -23.55, lon: -46.63 }]))
    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.55, lon: -46.63 })

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await waitFor(() => expect(result.current).toHaveLength(1))

    // poll sem movimento — mesma posição
    act(() => {
      rerender({ acs: [ac], icao: 'AAA111' })
    })

    // deve continuar com 1 ponto, não 2
    expect(result.current).toHaveLength(1)
  })

  it('não appenda posição quando aeronave rastreada não está na lista', async () => {
    fetchMock.mockResolvedValueOnce(routePayload([{ lat: -23.5, lon: -46.6 }]))

    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.5, lon: -46.6 })
    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await waitFor(() => expect(result.current).toHaveLength(1))

    // aeronave some da lista (ADS-B dropout)
    act(() => {
      rerender({ acs: [], icao: 'AAA111' })
    })

    expect(result.current).toHaveLength(1) // não muda
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — deduplicação e cap de pontos', () => {
  it('cap de 2000 pontos — descarta mais antigos', async () => {
    const route = Array.from({ length: 1999 }, (_, i) => ({ lat: -23.0 - i * 0.0001, lon: -46.0 }))
    fetchMock.mockResolvedValueOnce(routePayload(route))

    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.5, lon: -46.5 })

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    // após history (1999 pontos) + append imediato da posição live = 2000
    await waitFor(() => expect(result.current).toHaveLength(2000))

    // poll com posição idêntica à que já foi appendada — sem mudança
    const updatedAc = { ...ac, lat: -23.5, lon: -46.5 }
    act(() => {
      rerender({ acs: [updatedAc], icao: 'AAA111' })
    })
    expect(result.current).toHaveLength(2000)

    // mais um ponto — deve truncar para 2000
    const updatedAc2 = { ...ac, lat: -23.51, lon: -46.51 }
    act(() => {
      rerender({ acs: [updatedAc2], icao: 'AAA111' })
    })

    expect(result.current).toHaveLength(2000)
    // ponto mais antigo deve ter sido removido
    expect(result.current[0]).not.toEqual([-23.0, -46.0])
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — deselecionar aeronave', () => {
  it('limpa o trail quando trackedIcao vira null', async () => {
    fetchMock.mockResolvedValueOnce(routePayload([{ lat: -23.5, lon: -46.6 }]))
    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.5, lon: -46.6 })

    const { result, rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await waitFor(() => expect(result.current).toHaveLength(1))

    act(() => {
      rerender({ acs: [ac], icao: null })
    })

    expect(result.current).toEqual([])
  })

  it('cancela fetch em andamento ao deselecionar', async () => {
    let aborted = false
    fetchMock.mockImplementationOnce((_url: string, { signal }: { signal: AbortSignal }) => {
      signal.addEventListener('abort', () => {
        aborted = true
      })
      return new Promise(() => {}) // nunca resolve
    })

    const ac = makeAircraft({ icao_hex: 'AAA111' })
    const { rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await new Promise((r) => setTimeout(r, 10))

    act(() => {
      rerender({ acs: [ac], icao: null })
    })

    await new Promise((r) => setTimeout(r, 10))
    expect(aborted).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────

describe('useTrackPath — não refaz fetch para o mesmo ICAO', () => {
  it('não busca a rota novamente quando polls chegam com mesmo ICAO', async () => {
    const route = [{ lat: -23.5, lon: -46.6 }]
    fetchMock.mockResolvedValue(routePayload(route))

    const ac = makeAircraft({ icao_hex: 'AAA111', lat: -23.5, lon: -46.6 })
    const { rerender } = renderHook(
      ({ acs, icao }: { acs: Aircraft[]; icao: string | null }) => useTrackPath(acs, icao),
      { initialProps: { acs: [ac], icao: 'AAA111' } },
    )

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

    // simula 3 polls sem troca de ICAO
    act(() => {
      rerender({ acs: [{ ...ac, lat: -23.51 }], icao: 'AAA111' })
    })
    act(() => {
      rerender({ acs: [{ ...ac, lat: -23.52 }], icao: 'AAA111' })
    })
    act(() => {
      rerender({ acs: [{ ...ac, lat: -23.53 }], icao: 'AAA111' })
    })

    await new Promise((r) => setTimeout(r, 50))
    // fetch deve ter sido chamado apenas 1 vez (na seleção inicial)
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
