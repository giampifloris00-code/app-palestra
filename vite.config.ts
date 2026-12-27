import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/app-palestra/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png'],
      workbox: {
        // L'origine è condivisa con altre pagine: nomi propri per ogni cache.
        cacheId: 'app-palestra',
        globPatterns: ['**/*.{js,css,html,png,svg,wasm}'],
      },
      manifest: {
        id: '/app-palestra/',
        name: 'Palestra',
        short_name: 'Palestra',
        description: 'Allenamenti, recuperi e progressi',
        lang: 'it',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#101214',
        theme_color: '#101214',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['./src/test-setup.ts'],
  },
});
