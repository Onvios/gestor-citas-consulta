import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    // Proxy: el navegador llama a /api en el mismo origen que la web y Vite lo reenvía
    // al backend. Dentro de Docker, "localhost" es el propio contenedor del frontend,
    // así que allí el destino es el nombre del servicio (API_PROXY_TARGET=http://backend:5000).
    proxy: {
      '/api': process.env.API_PROXY_TARGET || 'http://localhost:5000',
    },
  },
})
