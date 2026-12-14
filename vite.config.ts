import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  // Electron file:// builds need relative assets. The installed PWA must use
  // root paths so F5 on a screen like /orders still loads /assets/*.js.
  base: process.env.DESKTOP_BUILD === '1' ? './' : '/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      injectManifest: { globIgnores: ['**/node_modules/**', '**/branding/**'] },
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      // Avoid injecting SW into Electron file:// builds when DESKTOP_BUILD=1
      injectRegister: process.env.DESKTOP_BUILD === '1' ? false : 'script',
      includeAssets: ['favicon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'screenshot-desktop.png', 'screenshot-mobile.png'],
      manifest: {
        name: 'Dosa Charcoal',
        short_name: 'Dosa Charcoal',
        description: 'Best food in town',
        theme_color: '#ffffff',
        background_color: '#7b1125',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ],
        screenshots: [
          {
            src: '/screenshot-desktop.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide'
          },
          {
            src: '/screenshot-mobile.png',
            sizes: '750x1334',
            type: 'image/png'
          }
        ]
      }
    }),
  ],
})
