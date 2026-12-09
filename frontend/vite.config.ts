import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El código del frontend solo usa rutas relativas (/api, /socket.io).
// El proxy de abajo existe únicamente para `npm run dev`; en producción Nginx hace ese trabajo.
const BACKEND_DEV = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020', // Smart TVs con Chromium antiguo (CLAUDE.md §3.1)
    outDir: 'dist', // Nginx sirve esta carpeta (infra/nginx/intranet-nginx-v2.conf → root .../dist)
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: BACKEND_DEV, changeOrigin: true },
      '/socket.io': { target: BACKEND_DEV, ws: true, changeOrigin: true },
    },
  },
});
