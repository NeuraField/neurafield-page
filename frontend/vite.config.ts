import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH: pasta onde o site fica publicado.
//   GitHub Pages → /neurafield-page/   (definido no workflow .github/workflows/deploy-frontend.yml)
//   Render, Vercel, Netlify ou localhost → /
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: { port: 5173 },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
});
