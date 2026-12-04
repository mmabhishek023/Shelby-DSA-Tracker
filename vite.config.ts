import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api/leetcode-graphql': {
        target: 'https://leetcode.com',
        changeOrigin: true,
        rewrite: () => '/graphql',
        headers: {
          Origin: 'https://leetcode.com',
          Referer: 'https://leetcode.com/problemset/',
        },
      },
      '/api/leetcode-all': {
        target: 'https://leetcode.com',
        changeOrigin: true,
        rewrite: () => '/api/problems/all/',
      },
    },
  },
});
