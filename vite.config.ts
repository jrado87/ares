import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Relativna osnova: ista gradnja deluje na GitHub Pages pod poljubnim imenom repozitorija.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate', injectRegister: false, includeAssets: ['icon.svg', 'icon-192.png'],
    manifest: {
      name: 'ARES, vremenska opazovalnica', short_name: 'ARES', description: 'Sedemdnevna napoved, lokalna razlaga vremena in sarkastičen asistent.', lang: 'sl',
      start_url: './', scope: './', display: 'standalone', background_color: '#05080d', theme_color: '#05080d', categories: ['weather', 'utilities'],
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
    workbox: {
      // Napoved shrani aplikacija sama skupaj s časom prejema, zato je tu namenoma ni. Glas upravlja predvajalnik.
      globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icon-*.png', 'sound/*.mp3'], globIgnores: ['voice/**'], navigateFallback: 'index.html', cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 3e6,
      runtimeCaching: [{ urlPattern: /countries-10m.*\.json$/, handler: 'CacheFirst', options: { cacheName: 'ares-obrisi', expiration: { maxEntries: 2 } } }],
    },
  })],
  test: { include: ['tests/*.test.ts'] },
});
