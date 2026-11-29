import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LiveTab } from '../components/Sidebar/LiveTab'
import { Aircraft } from '../interfaces/aircraft'

const makeAircraft = (overrides: Partial<Aircraft> = {}): Aircraft => ({
  icao_hex: 'E48832', callsign: 'PPAIS', owner: 'TEST OWNER',
  model: 'R44', operator: null, altitude: 800, ground_speed: 60, track: 90,
  vert_rate: 0, lat: -23.55, lon: -46.63, on_ground: 0,
  captured_at: new Date().toISOString(), type: 'helicopter', city: 'SP',
  ...overrides,
})

describe('LiveTab', () => {
  it('shows waiting message when list is empty', () => {
    render(<LiveTab aircrafts={[]} trackedIcao={null} onSelect={() => {}} />)
    expect(screen.getByText('Aguardando dados...')).toBeInTheDocument()
  })

  it('renders an aircraft row for each item', () => {
    const list = [makeAircraft({ icao_hex: 'AAA111', callsign: 'PP-ABC' }), makeAircraft({ icao_hex: 'BBB222', callsign: 'PT-XYZ' })]
    render(<LiveTab aircrafts={list} trackedIcao={null} onSelect={() => {}} />)
    expect(screen.getByText('PP-ABC')).toBeInTheDocument()
    expect(screen.getByText('PT-XYZ')).toBeInTheDocument()
  })

  it('does not render any helipad content', () => {
    const list = [makeAircraft()]
    render(<LiveTab aircrafts={list} trackedIcao={null} onSelect={() => {}} />)
    expect(screen.queryByText(/ciclos\/dia/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/CTLU/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Heliponto/i)).not.toBeInTheDocument()
  })

  it('shows callsign as icao_hex when callsign is null', () => {
    const ac = makeAircraft({ icao_hex: 'E48832', callsign: null })
    render(<LiveTab aircrafts={[ac]} trackedIcao={null} onSelect={() => {}} />)
    expect(screen.getByText('E48832')).toBeInTheDocument()
  })
})
