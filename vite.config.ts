import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

function mimiLanSignalingPlugin(): Plugin {
  return {
    name: 'mimi-lan-signaling',
    configureServer(server) {
      server.ws.on('mimi:bus', (data, client) => {
        for (const other of server.ws.clients) {
          if (other !== client) {
            other.send('mimi:bus', data);
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    basicSsl(),
    mimiLanSignalingPlugin(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectManifest: {
        // Keep large 3D `.glb` assets out of the PWA precache so `/` stays instant at 3 AM
        globIgnores: ['**/*.glb', '**/*.gltf'],
      },
      includeAssets: ['brand/mimi-icon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mimi — Babá Eletrônica P2P',
        short_name: 'Mimi',
        description: 'Babá eletrônica web gratuita, privada e P2P via WebRTC.',
        lang: 'pt-BR',
        theme_color: '#120D29',
        background_color: '#120D29',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/app',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
});
