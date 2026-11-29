import React, { createContext, useContext } from 'react'
import { useTracking } from '../hooks/useTracking'

interface TrackingContextValue {
  trackedIcao: string | null
  toggle:      (icao: string) => void
  clear:       () => void
}

const TrackingContext = createContext<TrackingContextValue | null>(null)

export function TrackingProvider({ children }: { children: React.ReactNode }) {
  const value = useTracking()
  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>
}

export function useTrackingContext(): TrackingContextValue {
  const ctx = useContext(TrackingContext)
  if (!ctx) throw new Error('useTrackingContext must be used inside TrackingProvider')
  return ctx
}
