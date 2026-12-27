import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // works at a domain root or a GitHub Pages subfolder
  plugins: [react(), VitePWA({
    registerType: 'prompt', // never reload while the user is typing
    manifest: {
      name: 'CPA Logbook', short_name: 'CPA Logbook',
      description: 'Your mistakes. Your progress. Your mastery.',
      start_url: './', scope: './', display: 'standalone',
      theme_color: '#0F172A', background_color: '#0F172A',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest}'] },
  })],
})
