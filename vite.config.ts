import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' permite hospedar em qualquer subpasta (GitHub Pages, Netlify, Vercel).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
