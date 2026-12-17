import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH lets the same build run at "/" (custom domain, Netlify, Cloudflare Pages)
// or at "/<repo-name>/" (GitHub Pages project site). Example:
//   BASE_PATH=/plate-culture/ npm run build
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  build: { target: 'es2019', cssCodeSplit: true },
  test: { environment: 'node' },
} as any);
