import { create } from 'zustand'

interface RoutesUiStore {
  showRoutes: boolean
  toggle: () => void
}

export const useRoutesUiStore = create<RoutesUiStore>((set) => ({
  showRoutes: true,
  toggle: () => set((s) => ({ showRoutes: !s.showRoutes })),
}))
