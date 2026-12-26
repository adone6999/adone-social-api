import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// VITE_BASE_PATH lets the same build target backend root ("/"), a GitHub
// Pages project path ("/adone-social/"), or a custom-domain subfolder.
const base = process.env.VITE_BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'github-pages-spa-fallback',
      closeBundle() {
        // GitHub Pages serves 404.html for unknown paths. Serving the SPA
        // shell there makes deep links like /discover and /profile/:uuid work
        // on refresh and on OAuth return.
        try {
          copyFileSync(resolve('dist/index.html'), resolve('dist/404.html'))
        } catch {
          // dist may not exist in non-build commands.
        }
      },
    },
  ],
  build: { outDir: 'dist', assetsDir: 'assets' },
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:8104', changeOrigin: true },
      '/health': { target: 'http://localhost:8104', changeOrigin: true },
    },
  },
})
