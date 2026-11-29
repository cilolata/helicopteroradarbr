import React, { createContext, useContext } from 'react'
import { Aircraft } from '../interfaces/aircraft'
import { useAircrafts } from '../hooks/useAircrafts'

interface AircraftContextValue {
  aircrafts: Aircraft[]
  error:     string | null
}

const AircraftContext = createContext<AircraftContextValue | null>(null)

export function AircraftProvider({ children }: { children: React.ReactNode }) {
  const value = useAircrafts()
  return <AircraftContext.Provider value={value}>{children}</AircraftContext.Provider>
}

export function useAircraftContext(): AircraftContextValue {
  const ctx = useContext(AircraftContext)
  if (!ctx) throw new Error('useAircraftContext must be used inside AircraftProvider')
  return ctx
}
