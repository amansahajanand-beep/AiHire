
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import routeHeads from './scripts/route-heads.mjs'

// Pages that exist in src/App.jsx.
// Keep this list synchronized with the React Router configuration.
const VALID_ROUTES = new Set([
  '/',
  '/pricing',
  '/pricing/starter',
  '/features/ai-resume-screening-software',
  '/solutions/ai-high-volume-hiring-software',
  '/blog/top-best-ai-resume-screening-software',
  '/about-us',
  '/contact-us',
  '/privacy-policy',
  '/terms-and-conditions',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/accept-invite',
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

// /.well-known/* holds machine-readable discovery files (for example ard.json). A file that does not exist must answer a real 404,
// not the HTML app page: crawlers and AI agents read an HTML 200 there as a broken file. Files that do exist are served as normal.
const wellKnownNotFound = () => {
  const guard = (rootDir) => (req, res, next) => {
    const pathname = (req.url || '/').split('?')[0]

    if (!pathname.startsWith('/.well-known/')) {
      return next()
    }

    let file
    try {
      file = path.resolve(rootDir, '.' + decodeURIComponent(pathname))
    } catch {
      file = ''
    }

    const inside = file.startsWith(rootDir + path.sep)

    if (inside && fs.existsSync(file) && fs.statSync(file).isFile()) {
      return next()
    }

    res.statusCode = 404
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    return res.end('Not found')
  }

  return {
    name: 'well-known-not-found',

    configureServer(server) {
      server.middlewares.use(guard(path.resolve(server.config.publicDir)))
    },

    configurePreviewServer(server) {
      server.middlewares.use(guard(path.resolve(server.config.root, server.config.build.outDir)))
    },
  }
}

// Dev server only (apply: 'serve', so it never touches `npm run build` or production): in the local page source, point the
// og:image / og:image:secure_url / twitter:image tags at this machine's own /images/ folder, so clicking the link in
// DevTools opens the local file instead of hirescop.com. The built pages keep the absolute https://hirescop.com URL.
const devLocalShareImage = () => ({
  name: 'dev-local-share-image',
  apply: 'serve',

  transformIndexHtml(html) {
    return html.replace(
      /(<meta\s+(?:property="og:image(?::secure_url)?"|name="twitter:image")\s+content=")https:\/\/hirescop\.com(\/images\/[^"]+")/g,
      '$1$2'
    )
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
      } else if (
        clean &&
        !path.extname(clean) &&
        !clean.startsWith('/api') &&
        (req.method === 'GET' || req.method === 'HEAD') &&
        fs.existsSync(path.join(outDir, 'app-shell.html'))
      ) {
        // Routes without their own pre-rendered HTML (/pricing/starter, /thank-you, unknown URLs...) get the clean SPA
        // shell, like the production server fallback, not index.html (which holds the whole home page + its hero image).
        req.url = `/app-shell.html${query ? `?${query}` : ''}`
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
      wellKnownNotFound(),
      devRouteStatus(),
      devLocalShareImage(),
      servePrerenderedPages(),
      routeHeads(),
    ],

    build: {
      rolldownOptions: {
        // The "b2" gives every built file a new address once, so browsers that stored a broken copy under an old name
        // (see scripts/serve-dist.mjs) fetch it again instead of showing a blank page.
        output: {
          entryFileNames: 'assets/[name]-b2-[hash].js',
          chunkFileNames: 'assets/[name]-b2-[hash].js',
          assetFileNames: 'assets/[name]-b2-[hash][extname]',
        },
      },
    },

    preview: {
      allowedHosts: [
        // Any Cloudflare Quick Tunnel (same rule as the dev server below), so the production build can be tried through a tunnel.
        '.trycloudflare.com',
        'nose-alcohol-miscellaneous-bags.trycloudflare.com',
        'zoning-laptops-franchise-purposes.trycloudflare.com',
      ],

      // Lets a production build made with VITE_PREVIEW_PROXY=true call the API at its own address (/api/...), so a public
      // tunnel only needs the preview port. Browsers then never contact the local backend directly, which Chrome's
      // Local Network Access rules would block. Override the target with VITE_PREVIEW_API_TARGET if the API is elsewhere.
      proxy: {
        '/api': {
          target: (env.VITE_PREVIEW_API_TARGET || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
          changeOrigin: true,
          secure: false,
        },
      },
    },

    server: {
      allowedHosts: [
        // Any Cloudflare Quick Tunnel (a new random <words>.trycloudflare.com each run). The leading dot is Vite's form for
        // "this domain and all of its subdomains"; nothing outside .trycloudflare.com is opened up.
        '.trycloudflare.com',
        'pluck-bullish-attire.ngrok-free.dev',
        'celebrity-somebody-tire-cfr.trycloudflare.com',
        'designated-jazz-disclosure-gary.trycloudflare.com',
        'deutsche-tool-impressive-linda.trycloudflare.com',
        'loc-endorsement-geo-consumption.trycloudflare.com',
        'convert-susan-towns-thumb.trycloudflare.com',
        'closes-shakira-minute-prove.trycloudflare.com',
        'colon-ethernet-placing-citysearch.trycloudflare.com',
        'elements-rod-duties-woods.trycloudflare.com',
        'victorian-teens-duck-shared.trycloudflare.com',
        'observe-regulatory-objective-murray.trycloudflare.com',
        'settled-ratio-inspector-reflection.trycloudflare.com',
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
