import React, { createContext, useContext, useState } from 'react'
import { Helipad } from '../interfaces/helipad'
import { useHelipads } from '../hooks/useHelipads'
import { useAircraftContext } from './AircraftContext'

interface HelipadContextValue {
  helipads:              Helipad[]
  visibleIndices:        Set<number>
  toggleHelipad:         (idx: number) => void
  toggleAllHelipads:     () => void
}

const HelipadContext = createContext<HelipadContextValue | null>(null)

export function HelipadProvider({ children }: { children: React.ReactNode }) {
  const { aircrafts } = useAircraftContext()
  const helipads = useHelipads(aircrafts)
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(new Set())

  function toggleHelipad(idx: number) {
    setVisibleIndices(prev => {
      const next = new Set(prev)
      next.has(idx) ? next.delete(idx) : next.add(idx)
      return next
    })
  }

  function toggleAllHelipads() {
    setVisibleIndices(prev =>
      prev.size === helipads.length
        ? new Set()
        : new Set(helipads.map((_, i) => i))
    )
  }

  return (
    <HelipadContext.Provider value={{ helipads, visibleIndices, toggleHelipad, toggleAllHelipads }}>
      {children}
    </HelipadContext.Provider>
  )
}

export function useHelipadContext(): HelipadContextValue {
  const ctx = useContext(HelipadContext)
  if (!ctx) throw new Error('useHelipadContext must be used inside HelipadProvider')
  return ctx
}
