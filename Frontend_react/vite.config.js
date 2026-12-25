import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  // Nạp biến môi trường từ file .env ở thư mục gốc SmartEdu_System
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const port = parseInt(env.FRONTEND_PORT || 5173, 10);

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    // Chỉ định Vite đọc trực tiếp file .env từ thư mục gốc
    envDir: '../',
    server: {
      port,
      host: true,
      strictPort: true,
      proxy: {
        '/uploads': {
          target: env.VITE_BACKEND_ORIGIN || 'http://localhost:5000',
          changeOrigin: true,
        },
      },
      hmr: {
        protocol: 'ws',
        clientPort: port,
      },
    }
  };
});
