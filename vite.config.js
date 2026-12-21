import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import versionHandler from './netlify/functions/bombsquad-versions.mjs'
import translationSafeJsx from './translationSafeJsx.js'

const versionApi = {
  name: 'bombsquad-version-api',
  configureServer(server) {
    server.middlewares.use('/.netlify/functions/bombsquad-versions', async (req, res, next) => {
      try {
        const request = new Request(new URL(req.url, 'http://localhost'), { method: req.method });
        const response = await versionHandler(request);
        res.statusCode = response.status;
        for (const [name, value] of response.headers) res.setHeader(name, value);
        res.end(await response.text());
      } catch (error) {
        next(error);
      }
    });
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react({ babel: { plugins: [translationSafeJsx] } }), versionApi],
  build: {
    // Code splitting mejorado
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase-vendor';
          if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return 'react-vendor';
        },
        onlyExplicitManualChunks: true,
      },
    },
    // Tamaño máximo de chunk para mejor división
    chunkSizeWarningLimit: 1000,
  },
  // Optimizaciones de desarrollo
  server: {
    // Precompilación de dependencias
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom'],
    },
  },
  // Compresión de assets
  assetsInlineLimit: 4096,
})
