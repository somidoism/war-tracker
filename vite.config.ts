import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localDiskPersistencePlugin } from './vite-local-persistence.mjs';

export default defineConfig({
  plugins: [react(), localDiskPersistencePlugin()],
  server: {
    port: 4027,
    strictPort: true,
    proxy: {
      '/api/todoist': {
        target: 'https://api.todoist.com/api/v1',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/todoist/, ''),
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
        rewrite: (p) => p.replace(/^\/api\/todoist/, ''),
      },
    },
  },
});
