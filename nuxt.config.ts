// https://nuxt.com/docs/api/configuration/nuxt-config
import Aura from '@primevue/themes/aura'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: true },
  typescript: { strict: true },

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
  },

  nitro: {
    prerender: {
      crawlLinks: true,
      routes: ['/', '/calculator', '/catalog', '/appliances', '/about'],
    },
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
    workbox: {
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
