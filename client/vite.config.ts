import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: true, // expose to LAN during dev as well (npm run dev)
  },
  preview: {
    port: 8080,
    host: true, // expose to LAN during preview/deploy
  },
  // VITE_* env vars are automatically available in the client bundle via import.meta.env
});
