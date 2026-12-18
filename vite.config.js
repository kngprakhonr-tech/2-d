import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built files also work from any folder.
// In development, /api calls go to the Express server (server/index.js) on port 8787.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
