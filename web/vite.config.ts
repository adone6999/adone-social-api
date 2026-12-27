import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// One frontend for adoneads.in: the marketing website plus AdOne Social.
// Served by the Go backend (see cmd/server/main.go spaHandler) at every route.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', assetsDir: 'assets' },
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:8104', changeOrigin: true },
      '/health': { target: 'http://localhost:8104', changeOrigin: true },
    },
  },
})
