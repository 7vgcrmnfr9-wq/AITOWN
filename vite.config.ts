import { defineConfig } from 'vite';

export default defineConfig({
  root: 'public',
  base: process.env.GITHUB_ACTIONS ? '/AITOWN/' : '/',
  build: { outDir: '../dist', emptyOutDir: true }
});
