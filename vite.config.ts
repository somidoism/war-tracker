import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 4027,
    strictPort: true,
    proxy: {
      '/api/todoist': {
        target: 'https://api.todoist.com/api/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/todoist/, ''),
      },
    },
  },
  preview: {
    port: 4028,
    strictPort: true,
    proxy: {
      '/api/todoist': {
        target: 'https://api.todoist.com/api/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/todoist/, ''),
      },
    },
  },
});
