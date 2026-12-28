import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Aplicația stă la /app/, deci și fișierele ei (JS, CSS) se cer de acolo.
  base: '/app/',
  plugins: [react(), tailwindcss()],
  server: {
    // La dezvoltare pagina vine de la Vite, iar datele de la Node-RED.
    // Alt server: API_TARGET=http://127.0.0.1:1890 npm run dev:web
    proxy: { '/api': process.env.API_TARGET || 'http://127.0.0.1:1880' },
  },
});
