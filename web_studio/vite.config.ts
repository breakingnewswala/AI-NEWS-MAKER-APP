import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/*.json',
          '**/*.json.bak',
          '**/uploads/**',
          '**/node_modules/**',
        ],
      },
    },
    esbuild: {
      drop: ['debugger'],
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normId = id.replace(/\\/g, '/');
            if (normId.includes('/node_modules/')) {
              if (/\/node_modules\/(firebase|@firebase)\//.test(normId)) {
                return 'vendor-firebase';
              }
              if (/\/node_modules\/(@google\/genai|openai)\//.test(normId)) {
                return 'vendor-ai';
              }
              if (/\/node_modules\/(motion|framer-motion)\//.test(normId)) {
                return 'vendor-motion';
              }
              if (/\/node_modules\/lucide-react\//.test(normId)) {
                return 'vendor-icons';
              }
              if (/\/node_modules\/(remotion|@remotion)\//.test(normId)) {
                return 'vendor-remotion';
              }
              if (/\/node_modules\/html2canvas\//.test(normId)) {
                return 'vendor-canvas';
              }
              if (/\/node_modules\/(react|react-dom|scheduler)\//.test(normId)) {
                return 'vendor-react';
              }
              return 'vendor';
            }
          },
        },
      },
    },
  };
});
