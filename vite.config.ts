import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-motion': ['framer-motion', 'lucide-react', 'sonner'],
          'vendor-sheets': ['xlsx', 'papaparse'],
        },
      },
    },
  },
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
