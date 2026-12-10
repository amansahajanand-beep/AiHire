
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

// Pages that exist in src/App.jsx.
// Keep this list synchronized with the React Router configuration.
const VALID_ROUTES = new Set([
  '/',
  '/pricing',
  '/pricing/starter',
  '/about-us',
  '/contact-us',
  '/privacy-policy',
  '/terms-and-conditions',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/thank-you',
  '/dashboard',
  '/candidates',
  '/jobs',
  '/jobs/create',
  '/resume-screening',
  '/ai-analysis',
  '/automation',
  '/hiring-activity',
  '/settings',
])

// Match existing dynamic routes.
const isValidRoute = (pathname) => {
  if (VALID_ROUTES.has(pathname)) return true

  if (/^\/candidates\/[^/]+$/.test(pathname)) return true
  if (/^\/jobs\/[^/]+$/.test(pathname)) return true

  return false
}

// Return the React application with an actual HTTP 404 status
// for unknown browser page requests.
const devRouteStatus = () => ({
  name: 'dev-route-status',

  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next()
      }

      const accept = req.headers.accept || ''

      // Only check browser document requests.
      if (!accept.includes('text/html')) {
        return next()
      }

      const pathname = new URL(
        req.url || '/',
        'http://localhost'
      ).pathname.replace(/\/+$/, '') || '/'

      // Leave API calls, Vite internals and static assets untouched.
      if (
        pathname.startsWith('/api/') ||
        pathname.startsWith('/@') ||
        pathname.startsWith('/node_modules/') ||
        path.extname(pathname)
      ) {
        return next()
      }

      if (isValidRoute(pathname)) {
        return next()
      }

      try {
        const indexPath = path.resolve(server.config.root, 'index.html')
        const source = fs.readFileSync(indexPath, 'utf-8')
        const html = await server.transformIndexHtml(req.url || '/', source)

        res.statusCode = 404
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')

        if (req.method === 'HEAD') {
          return res.end()
        }

        return res.end(html)
      } catch (error) {
        return next(error)
      }
    })
  },
})

// Existing prerender support for vite preview.
const servePrerenderedPages = () => ({
  name: 'serve-prerendered-pages',

  configurePreviewServer(server) {
    const outDir = path.resolve(
      server.config.root,
      server.config.build.outDir
    )

    server.middlewares.use((req, _res, next) => {
      const [pathname, query] = (req.url || '/').split('?')
      const clean = pathname.replace(/\/+$/, '')

      if (
        clean &&
        !path.extname(clean) &&
        fs.existsSync(path.join(outDir, clean, 'index.html'))
      ) {
        req.url = `${clean}/index.html${query ? `?${query}` : ''}`
      }

      next()
    })
  },
})

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const fallback =
    command === 'serve'
      ? 'http://localhost:8000'
      : 'https://ai-hire-chi.vercel.app'

  const target = (env.VITE_API_BASE_URL || fallback).replace(/\/+$/, '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      devRouteStatus(),
      servePrerenderedPages(),
    ],

    preview: {
      allowedHosts: [
        'nose-alcohol-miscellaneous-bags.trycloudflare.com',
        'zoning-laptops-franchise-purposes.trycloudflare.com',
      ],
    },

    server: {
      allowedHosts: [
        'pluck-bullish-attire.ngrok-free.dev',
        'celebrity-somebody-tire-cfr.trycloudflare.com',
        'designated-jazz-disclosure-gary.trycloudflare.com',
        'deutsche-tool-impressive-linda.trycloudflare.com',
        'loc-endorsement-geo-consumption.trycloudflare.com',
        'convert-susan-towns-thumb.trycloudflare.com',
        'closes-shakira-minute-prove.trycloudflare.com',
        'colon-ethernet-placing-citysearch.trycloudflare.com',
      ],

      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          secure: true,
        },
      },
    },
  }
})
