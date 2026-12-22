import { create } from 'zustand'

interface NoiseUiStore {
  showNoise: boolean
  toggle: () => void
}

export const useNoiseUiStore = create<NoiseUiStore>((set) => ({
  showNoise: false,
  toggle: () => set((s) => ({ showNoise: !s.showNoise })),
}))
