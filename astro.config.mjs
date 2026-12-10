import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

// output: "server" => cada endpoint de src/pages/api se despliega como
// una Serverless Function en Vercel. Ningún dato sensible se renderiza en el cliente.
export default defineConfig({
  output: 'server',
  adapter: vercel(),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    server: {
      watch: {
        // En equipos de escritorio el límite de instancias inotify del usuario
        // se agota con las apps abiertas y `astro dev` falla con EMFILE.
        // Polling evita crear watches nativos; el proyecto es chico, el costo es mínimo.
        usePolling: true,
        interval: 500,
      },
    },
  },
});
