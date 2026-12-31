import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/todoist': {
        target: 'https://api.todoist.com/api/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/todoist/, ''),
      },
    },
  },
  preview: {
    proxy: {
      '/api/todoist': {
        target: 'https://api.todoist.com/api/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/todoist/, ''),
      },
    },
  },
});
