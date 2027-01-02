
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
  '/blog',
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
  if (/^\/blog\/[^/]+$/.test(pathname)) return true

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
        pathname.startsWith('/images/') ||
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
// og:image / og:image:secure_url / twitter:image tags at this machine's own /images/ folder and blog pictures, so clicking the link in
// DevTools opens the local file instead of hirescop.com. The built pages keep the absolute https://hirescop.com URL.
const devLocalShareImage = () => ({
  name: 'dev-local-share-image',
  apply: 'serve',

  transformIndexHtml(html) {
    return html.replace(
      /(<meta\s+(?:property="og:image(?::secure_url)?"|name="twitter:image")\s+content=")https:\/\/hirescop\.com(\/(?:images|api\/blog\/images)\/[^"]+")/g,
      '$1$2'
    )
  },
})

// Dev server only. Facebook, LinkedIn, X and WhatsApp open a shared link themselves and then go to the address in its og:url tag. That is
// hirescop.com, which does not have a post that is still being tested, so they showed the home page. When they come through a public test
// address (a Cloudflare tunnel), they get that address in the tags. Browsers still get the real ones, so "View page source" is not changed.
const SHARE_BOTS = /facebookexternalhit|facebot|meta-external|twitterbot|linkedinbot|whatsapp|telegrambot|slackbot|discordbot/i

const shareTagsForTests = () => ({
  name: 'share-tags-for-tests',
  apply: 'serve',

  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const host = req.headers.host || ''
      const pathname = (req.url || '/').split('?')[0]

      if (
        req.method !== 'GET' ||
        !SHARE_BOTS.test(req.headers['user-agent'] || '') ||
        !/^[a-z0-9.-]+\.[a-z]+$/i.test(host) ||
        /^\/(api|images|@[^/]*|node_modules)\//.test(pathname) ||
        path.extname(pathname)
      ) {
        return next()
      }

      try {
        const source = fs.readFileSync(path.resolve(server.config.root, 'index.html'), 'utf-8')
        const html = await server.transformIndexHtml(req.url, source, req.url) // the last one: which page's tags (scripts/route-heads.mjs)
        const site = `https://${host}`

        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        return res.end(html.replaceAll('https://hirescop.com', site).replace(/(<meta\s[^>]*content=")(?=\/(?:images|api)\/)/g, `$1${site}`))
      } catch (error) {
        return next(error)
      }
    })
  },
})

// One address per page, like the live server: /pricing/ -> 301 -> /pricing (dev server and `vite preview`).
// no-store: a browser must not remember this redirect for localhost, where other projects use the same port.
const noTrailingSlash = () => {
  const redirect = (req, res, next) => {
    const [, pathname, query] = /^([^?]*)(.*)$/s.exec(req.url || '/')

    if (
      (req.method !== 'GET' && req.method !== 'HEAD') ||
      !/[^/]\/+$/.test(pathname) ||
      /^\/(api|@[^/]*|node_modules|\.well-known)\//.test(pathname)
    ) {
      return next()
    }

    // A single slash at the start, so the target can never be another site (//example.com).
    const clean = pathname.replace(/\/+$/, '').replace(/^[\\/]+/, '/')
    res.writeHead(301, { Location: clean + query, 'Cache-Control': 'no-store' })
    return res.end()
  }

  return {
    name: 'no-trailing-slash',

    configureServer(server) {
      server.middlewares.use(redirect)
    },

    configurePreviewServer(server) {
      server.middlewares.use(redirect)
    },
  }
}

// The pictures of the blog posts, /images/<name> (without .webp, unlike the website's own pictures): the backend has them.
// On the live site they are files that it writes (backend/app/blog_page.py).
const blogPictures = (options) => ({
  '^/images/[a-z0-9-]+(\\?.*)?$': { ...options, rewrite: (address) => `/api/blog${address}` },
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
        !clean.startsWith('/images/') &&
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
  const api = { target, changeOrigin: true, secure: true }
  const previewApi = { target: (env.VITE_PREVIEW_API_TARGET || 'http://127.0.0.1:8000').replace(/\/+$/, ''), changeOrigin: true, secure: false }

  return {
    plugins: [
      react(),
      tailwindcss(),
      noTrailingSlash(),
      wellKnownNotFound(),
      devRouteStatus(),
      devLocalShareImage(),
      shareTagsForTests(),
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
        '/api': previewApi,
        ...blogPictures(previewApi),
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
        '/api': api,
        ...blogPictures(api),
      },
    },
  }
})
