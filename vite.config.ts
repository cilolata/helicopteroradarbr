import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss(), react()],
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
          pdf:      ['jspdf', 'jspdf-autotable'],
        },
      },
    },
  },
  server: {
    proxy: {
      '/aircrafts': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    globals:     true,
    setupFiles:  ['./src/__tests__/setup.ts'],
    typecheck:   { tsconfig: './tsconfig.test.json' },
  },
})
