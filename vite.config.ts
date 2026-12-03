import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' permite hospedar em qualquer subpasta (GitHub Pages, Netlify, Vercel).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // VITE_INLINE_ASSETS=1 embute o .wasm do SQLite como data URI (build de arquivo único, usado no artefato).
  build: process.env.VITE_INLINE_ASSETS ? { assetsInlineLimit: 100_000_000 } : {},
});
