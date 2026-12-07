import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Dev server: with no .env, talk to the local FastAPI backend (the old hosted default no longer exists).
  const fallback = command === 'serve' ? 'http://localhost:8000' : 'https://ai-hire-chi.vercel.app'
  const target = (env.VITE_API_BASE_URL || fallback).replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss()],
    preview: {
      // Hostnames (besides localhost) that may reach `vite preview`, e.g. a Cloudflare tunnel.
      allowedHosts: ['nose-alcohol-miscellaneous-bags.trycloudflare.com'],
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
