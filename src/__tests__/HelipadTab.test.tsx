import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HelipadTab } from '../components/Sidebar/HelipadTab'
import { Helipad } from '../interfaces/helipad'

vi.mock('../queries/useHelipadsQuery')
vi.mock('../stores/helipadUiStore')

import { useHelipadsQuery } from '../queries/useHelipadsQuery'
import { useHelipadUiStore } from '../stores/helipadUiStore'

const baseCtlu = {
  status: 'Não encontrado' as const,
  referencia: null,
  ciclo_diurno: null,
  ciclo_vespertino: null,
  link: '',
  processo: '',
}
const baseEiv = {
  status: 'Não encontrada' as const,
  ciclo_diurno: null,
  ciclo_vespertino: null,
  link: '',
  processo: '',
  parecer: '',
}

const makeHelipad = (overrides: Partial<Helipad> = {}): Helipad => ({
  name: 'Heliponto Teste ABC',
  address: 'Rua Exemplo, 123',
  lat: -23.55,
  lon: -46.63,
  ctlu: baseCtlu,
  eiv: baseEiv,
  ...overrides,
})

const defaultUiStore = {
  visibleIndices: new Set<number>(),
  landingCounts: [],
  toggle: vi.fn(),
  toggleAll: vi.fn(),
  setLandingCounts: vi.fn(),
}

beforeEach(() => {
  vi.mocked(useHelipadsQuery).mockReturnValue({ data: [], error: null } as any)
  vi.mocked(useHelipadUiStore).mockReturnValue(defaultUiStore as any)
})

describe('HelipadTab', () => {
  it('shows loading message when list is empty', () => {
    render(<HelipadTab />)
    expect(screen.getByText('Carregando helipontos...')).toBeInTheDocument()
  })

  it('renders helipad name without "Heliponto " prefix', () => {
    vi.mocked(useHelipadsQuery).mockReturnValue({ data: [makeHelipad()], error: null } as any)
    render(<HelipadTab />)
    expect(screen.getByText('Teste ABC')).toBeInTheDocument()
  })

  it('shows ciclos/dia label for CTLU-deferido helipads', () => {
    const hp = makeHelipad({
      ctlu: { ...baseCtlu, status: 'Deferido', ciclo_diurno: 10, ciclo_vespertino: 4, referencia: 'REF-001', link: '' },
    })
    vi.mocked(useHelipadsQuery).mockReturnValue({ data: [hp], error: null } as any)
    render(<HelipadTab />)
    expect(screen.getByText('ciclos/dia')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  it('does not render any aircraft-specific content', () => {
    vi.mocked(useHelipadsQuery).mockReturnValue({ data: [makeHelipad()], error: null } as any)
    render(<HelipadTab />)
    expect(screen.queryByText(/\d+ft/)).not.toBeInTheDocument()
    expect(screen.queryByText(/\d+kt/)).not.toBeInTheDocument()
    expect(screen.queryByText('Aguardando dados...')).not.toBeInTheDocument()
  })

  it('renders search input when helipads are present', () => {
    vi.mocked(useHelipadsQuery).mockReturnValue({ data: [makeHelipad()], error: null } as any)
    render(<HelipadTab />)
    expect(screen.getByPlaceholderText('Buscar heliponto...')).toBeInTheDocument()
  })
})
