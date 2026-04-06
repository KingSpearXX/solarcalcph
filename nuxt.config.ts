// https://nuxt.com/docs/api/configuration/nuxt-config
import Aura from '@primevue/themes/aura'

// Lean build mode: enable with `LEAN=1 npm run build` (or use `npm run build:lean`).
// Disables source maps, minification, prerendering, Workbox asset scanning, and
// devtools — all the steps that balloon RAM use during a Nuxt + Vite build.
const LEAN = process.env.LEAN === '1' || process.env.LEAN === 'true'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: !LEAN },
  typescript: { strict: !LEAN, typeCheck: false },
  sourcemap: LEAN ? false : { server: true, client: true },

  modules: [
    '@primevue/nuxt-module',
    '@pinia/nuxt',
    '@vite-pwa/nuxt',
  ],

  css: [
    'primeicons/primeicons.css',
    '~/assets/css/main.css',
  ],

  app: {
    head: {
      title: 'Solar Calculator PH',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Plan and size your off-grid solar system for the Philippines. Free, offline-capable, no signup.' },
        { name: 'theme-color', content: '#f59e0b' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icons/icon.svg' },
      ],
    },
  },

  primevue: {
    options: {
      ripple: true,
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: '.dark',
        },
      },
    },
  },

  vite: {
    server: {
      allowedHosts: true,
    },
    // In lean mode skip minification and source maps — both spike memory.
    build: LEAN
      ? {
          minify: false,
          sourcemap: false,
          cssMinify: false,
          reportCompressedSize: false,
          chunkSizeWarningLimit: 2000,
        }
      : undefined,
  },

  nitro: {
    // Always prerender the listed routes — `nuxt generate` needs this to produce
    // the static HTML files that nginx serves. In lean mode we just disable the
    // link crawler so we render exactly these 5 pages and nothing more.
    prerender: {
      crawlLinks: !LEAN,
      routes: ['/', '/calculator', '/catalog', '/appliances', '/about'],
      failOnError: false,
    },
    minify: !LEAN,
    sourceMap: !LEAN,
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Solar Calculator PH',
      short_name: 'SolarCalc',
      description: 'Off-grid solar sizing for the Philippines',
      theme_color: '#f59e0b',
      background_color: '#0f172a',
      display: 'standalone',
      start_url: '/',
      icons: [
        { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
      ],
    },
    workbox: LEAN
      ? {
          // Lean mode: minimal Workbox precache so it doesn't scan the whole output.
          navigateFallback: '/',
          globPatterns: ['**/*.{html,css,js}'],
        }
      : {
          navigateFallback: '/',
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2,json}'],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'api-cache' },
            },
          ],
        },
    devOptions: { enabled: false },
  },
})
