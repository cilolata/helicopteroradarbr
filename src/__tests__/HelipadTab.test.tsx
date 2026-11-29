import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HelipadTab } from '../components/Sidebar/HelipadTab'
import { Helipad } from '../interfaces/helipad'

const baseCtlu = { status: 'Não encontrado' as const, referencia: null, ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '' }
const baseEiv  = { status: 'Não encontrada' as const, ciclo_diurno: null, ciclo_vespertino: null, link: '', processo: '', parecer: '' }

const makeHelipad = (overrides: Partial<Helipad> = {}): Helipad => ({
  name: 'Heliponto Teste ABC',
  address: 'Rua Exemplo, 123',
  lat: -23.55, lon: -46.63,
  ctlu: baseCtlu, eiv: baseEiv,
  landings: 0,
  ...overrides,
})

describe('HelipadTab', () => {
  it('shows loading message when list is empty', () => {
    render(<HelipadTab helipads={[]} visibleIndices={new Set()} onToggleHelipad={() => {}} onToggleAll={() => {}} />)
    expect(screen.getByText('Carregando helipontos...')).toBeInTheDocument()
  })

  it('renders helipad name without "Heliponto " prefix', () => {
    render(<HelipadTab helipads={[makeHelipad()]} visibleIndices={new Set()} onToggleHelipad={() => {}} onToggleAll={() => {}} />)
    expect(screen.getByText('Teste ABC')).toBeInTheDocument()
  })

  it('shows ciclos/dia label for CTLU-deferido helipads', () => {
    const hp = makeHelipad({
      ctlu: { ...baseCtlu, status: 'Deferido', ciclo_diurno: 10, ciclo_vespertino: 4, referencia: 'REF-001', link: '' },
    })
    render(<HelipadTab helipads={[hp]} visibleIndices={new Set()} onToggleHelipad={() => {}} onToggleAll={() => {}} />)
    expect(screen.getByText('ciclos/dia')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  it('does not render any aircraft-specific content (callsign, altitude)', () => {
    const hp = makeHelipad()
    render(<HelipadTab helipads={[hp]} visibleIndices={new Set()} onToggleHelipad={() => {}} onToggleAll={() => {}} />)
    expect(screen.queryByText(/\d+ft/)).not.toBeInTheDocument()
    expect(screen.queryByText(/\d+kt/)).not.toBeInTheDocument()
    expect(screen.queryByText('Aguardando dados...')).not.toBeInTheDocument()
  })

  it('renders search input when helipads are present', () => {
    render(<HelipadTab helipads={[makeHelipad()]} visibleIndices={new Set()} onToggleHelipad={() => {}} onToggleAll={() => {}} />)
    expect(screen.getByPlaceholderText('Buscar heliponto...')).toBeInTheDocument()
  })
})
