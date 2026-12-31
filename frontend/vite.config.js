import { defineConfig, loadEnv } from 'vite';
import { cwd, env } from 'node:process';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const config = loadEnv(mode, cwd(), 'API_');
  const proxy = {
    '/api': { target: config.API_PROXY_TARGET || 'http://127.0.0.1:5000', changeOrigin: true },
  };
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    define: { 'import.meta.env.DEMO_ONLY': JSON.stringify(env.VERCEL_ENV === 'preview') },
  };
});
