import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import path from 'node:path'

export default defineConfig({
  plugins: [uni()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['legacy-js-api'],
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_ORIGIN || 'https://mail.popyq.com',
        changeOrigin: true,
        secure: true,
      },
      '/realtime': {
        target: (process.env.VITE_API_ORIGIN || 'https://mail.popyq.com').replace(/^http/, 'ws'),
        ws: true,
        changeOrigin: true,
        secure: true,
      },
      '/proxy': {
        target: process.env.VITE_API_ORIGIN || 'https://mail.popyq.com',
        changeOrigin: true,
        secure: true,
      },
      '/attachments': {
        target: process.env.VITE_API_ORIGIN || 'https://mail.popyq.com',
        changeOrigin: true,
        secure: true,
      },
      '/static': {
        target: process.env.VITE_API_ORIGIN || 'https://mail.popyq.com',
        changeOrigin: true,
        secure: true,
      },
      '/oss': {
        target: process.env.VITE_API_ORIGIN || 'https://mail.popyq.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
