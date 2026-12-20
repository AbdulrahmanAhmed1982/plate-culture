import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH lets the same build run at "/" (custom domain, Netlify, Cloudflare Pages)
// or at "/<repo-name>/" (GitHub Pages project site). Example:
//   BASE_PATH=/plate-culture/ npm run build
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  build: {
    target: 'es2019',
    cssCodeSplit: true,
    // Long-lived vendor chunks: app updates don't invalidate the React / animation code in browser caches.
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
        },
      },
    },
  },
  test: { environment: 'node' },
} as any);
