import { create } from 'zustand'

interface TrackingStore {
  trackedIcao: string | null
  toggle: (icao: string) => void
  clear: () => void
}

export const useTrackingStore = create<TrackingStore>((set) => ({
  trackedIcao: null,
  toggle: (icao) => set((s) => ({ trackedIcao: s.trackedIcao === icao ? null : icao })),
  clear: () => set({ trackedIcao: null }),
}))
