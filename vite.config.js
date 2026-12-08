import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

// `vite preview` only serves a folder's index.html for "/pricing/"; real hosts (nginx try_files, Vercel) also do it for
// "/pricing". This makes the preview behave the same, so each prerendered page (own <title>, description, canonical) is
// what a direct visit or refresh receives. Preview only: it does not touch the build or the dev server.
const servePrerenderedPages = () => ({
  name: 'serve-prerendered-pages',
  configurePreviewServer(server) {
    const outDir = path.resolve(server.config.root, server.config.build.outDir)
    server.middlewares.use((req, _res, next) => {
      const [pathname, query] = (req.url || '/').split('?')
      const clean = pathname.replace(/\/+$/, '')
      if (clean && !path.extname(clean) && fs.existsSync(path.join(outDir, clean, 'index.html'))) {
        req.url = `${clean}/index.html${query ? `?${query}` : ''}`
      }
      next()
    })
  },
})

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Dev server: with no .env, talk to the local FastAPI backend (the old hosted default no longer exists).
  const fallback = command === 'serve' ? 'http://localhost:8000' : 'https://ai-hire-chi.vercel.app'
  const target = (env.VITE_API_BASE_URL || fallback).replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss(), servePrerenderedPages()],
    preview: {
      // Hostnames (besides localhost) that may reach `vite preview`, e.g. a Cloudflare tunnel.
      allowedHosts: [
        'nose-alcohol-miscellaneous-bags.trycloudflare.com',
        'zoning-laptops-franchise-purposes.trycloudflare.com',
      ],
    },
    server: {
      // Hostnames (besides localhost) that may reach the dev server, e.g. an ngrok or Cloudflare tunnel.
      allowedHosts: [
        'pluck-bullish-attire.ngrok-free.dev',
        'celebrity-somebody-tire-cfr.trycloudflare.com',
        'designated-jazz-disclosure-gary.trycloudflare.com',
        'deutsche-tool-impressive-linda.trycloudflare.com',
      ],
      proxy: {
        // Proxy all /api/* calls to the backend (VITE_API_BASE_URL)
        '/api': {
          target,
          changeOrigin: true,
          secure: true,
        },
      },
    },
  }
})
