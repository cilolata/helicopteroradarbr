import { create } from 'zustand'

interface HelipadUiStore {
  visibleIndices:    Set<number>
  landingCounts:     number[]
  toggle:            (idx: number) => void
  toggleAll:         (total: number) => void
  setLandingCounts:  (counts: number[]) => void
}

export const useHelipadUiStore = create<HelipadUiStore>((set) => ({
  visibleIndices: new Set(),
  landingCounts: [],

  toggle: (idx) =>
    set((s) => {
      const next = new Set(s.visibleIndices)
      next.has(idx) ? next.delete(idx) : next.add(idx)
      return { visibleIndices: next }
    }),

  toggleAll: (total) =>
    set((s) => ({
      visibleIndices:
        s.visibleIndices.size === total
          ? new Set()
          : new Set(Array.from({ length: total }, (_, i) => i)),
    })),

  setLandingCounts: (counts) => set({ landingCounts: counts }),
}))
