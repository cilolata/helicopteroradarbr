import { describe, it, expect, beforeEach } from 'vitest'
import { useTrackingStore } from '../stores/trackingStore'
import { useHelipadUiStore } from '../stores/helipadUiStore'
import { useRoutesUiStore } from '../stores/routesUiStore'

// ─── trackingStore ────────────────────────────────────────────────────────────

describe('trackingStore', () => {
  beforeEach(() => {
    useTrackingStore.setState({ trackedIcao: null })
  })

  it('estado inicial: trackedIcao é null', () => {
    expect(useTrackingStore.getState().trackedIcao).toBeNull()
  })

  it('toggle com novo ICAO seleciona a aeronave', () => {
    useTrackingStore.getState().toggle('E48832')
    expect(useTrackingStore.getState().trackedIcao).toBe('E48832')
  })

  it('toggle no ICAO já selecionado deseleciona (vira null)', () => {
    useTrackingStore.getState().toggle('E48832')
    useTrackingStore.getState().toggle('E48832')
    expect(useTrackingStore.getState().trackedIcao).toBeNull()
  })

  it('toggle em ICAO diferente troca a seleção', () => {
    useTrackingStore.getState().toggle('AAA111')
    useTrackingStore.getState().toggle('BBB222')
    expect(useTrackingStore.getState().trackedIcao).toBe('BBB222')
  })

  it('clear() redefine trackedIcao para null', () => {
    useTrackingStore.getState().toggle('E48832')
    useTrackingStore.getState().clear()
    expect(useTrackingStore.getState().trackedIcao).toBeNull()
  })

  it('clear() em estado já null não causa erro', () => {
    expect(() => useTrackingStore.getState().clear()).not.toThrow()
    expect(useTrackingStore.getState().trackedIcao).toBeNull()
  })

  it('múltiplos toggles em sequência funcionam corretamente', () => {
    useTrackingStore.getState().toggle('A')
    useTrackingStore.getState().toggle('B')
    useTrackingStore.getState().toggle('B') // deseleciona B
    expect(useTrackingStore.getState().trackedIcao).toBeNull()
  })
})

// ─── helipadUiStore ───────────────────────────────────────────────────────────

describe('helipadUiStore', () => {
  beforeEach(() => {
    useHelipadUiStore.setState({ visibleIndices: new Set(), landingCounts: [] })
  })

  it('estado inicial: visibleIndices vazio e landingCounts vazio', () => {
    const s = useHelipadUiStore.getState()
    expect(s.visibleIndices.size).toBe(0)
    expect(s.landingCounts).toHaveLength(0)
  })

  it('toggle(0) adiciona índice ao Set', () => {
    useHelipadUiStore.getState().toggle(0)
    expect(useHelipadUiStore.getState().visibleIndices.has(0)).toBe(true)
  })

  it('toggle(0) novamente remove o índice (toggle inverso)', () => {
    useHelipadUiStore.getState().toggle(0)
    useHelipadUiStore.getState().toggle(0)
    expect(useHelipadUiStore.getState().visibleIndices.has(0)).toBe(false)
  })

  it('toggle em índices distintos adiciona todos', () => {
    useHelipadUiStore.getState().toggle(0)
    useHelipadUiStore.getState().toggle(2)
    const { visibleIndices } = useHelipadUiStore.getState()
    expect(visibleIndices.has(0)).toBe(true)
    expect(visibleIndices.has(2)).toBe(true)
    expect(visibleIndices.size).toBe(2)
  })

  it('toggleAll(3) com Set vazio seleciona todos os índices', () => {
    useHelipadUiStore.getState().toggleAll(3)
    const { visibleIndices } = useHelipadUiStore.getState()
    expect(visibleIndices.size).toBe(3)
    expect(visibleIndices.has(0)).toBe(true)
    expect(visibleIndices.has(1)).toBe(true)
    expect(visibleIndices.has(2)).toBe(true)
  })

  it('toggleAll(3) com todos visíveis limpa o Set', () => {
    useHelipadUiStore.setState({ visibleIndices: new Set([0, 1, 2]) })
    useHelipadUiStore.getState().toggleAll(3)
    expect(useHelipadUiStore.getState().visibleIndices.size).toBe(0)
  })

  it('toggleAll(3) com seleção parcial seleciona todos', () => {
    useHelipadUiStore.setState({ visibleIndices: new Set([0]) })
    useHelipadUiStore.getState().toggleAll(3)
    expect(useHelipadUiStore.getState().visibleIndices.size).toBe(3)
  })

  it('setLandingCounts atualiza o array corretamente', () => {
    useHelipadUiStore.getState().setLandingCounts([1, 0, 3])
    expect(useHelipadUiStore.getState().landingCounts).toEqual([1, 0, 3])
  })

  it('setLandingCounts com array vazio zera os contadores', () => {
    useHelipadUiStore.getState().setLandingCounts([5, 2])
    useHelipadUiStore.getState().setLandingCounts([])
    expect(useHelipadUiStore.getState().landingCounts).toHaveLength(0)
  })

  it('visibleIndices retorna novo Set a cada atualização (imutabilidade)', () => {
    const before = useHelipadUiStore.getState().visibleIndices
    useHelipadUiStore.getState().toggle(0)
    const after = useHelipadUiStore.getState().visibleIndices
    expect(before).not.toBe(after)
  })
})

// ─── routesUiStore ────────────────────────────────────────────────────────────

describe('routesUiStore', () => {
  beforeEach(() => {
    useRoutesUiStore.setState({ showRoutes: true })
  })

  it('estado inicial: showRoutes é true', () => {
    expect(useRoutesUiStore.getState().showRoutes).toBe(true)
  })

  it('toggle() muda showRoutes de true para false', () => {
    useRoutesUiStore.getState().toggle()
    expect(useRoutesUiStore.getState().showRoutes).toBe(false)
  })

  it('toggle() muda showRoutes de false para true', () => {
    useRoutesUiStore.setState({ showRoutes: false })
    useRoutesUiStore.getState().toggle()
    expect(useRoutesUiStore.getState().showRoutes).toBe(true)
  })

  it('dois toggles consecutivos restauram o estado original', () => {
    useRoutesUiStore.getState().toggle()
    useRoutesUiStore.getState().toggle()
    expect(useRoutesUiStore.getState().showRoutes).toBe(true)
  })
})
