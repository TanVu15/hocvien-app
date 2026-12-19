import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // '@/…' = phần Dinh dưỡng chép từ PTSp (giữ nguyên đường import gốc)
  resolve: { alias: { '@': fileURLToPath(new URL('./src/nutrition', import.meta.url)) } },
  server: { port: 5180 },
  preview: { port: 4180 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('firebase')) return 'firebase'
          if (id.includes('lucide-react')) return 'icons'
          return 'vendor'
        },
      },
    },
  },
})
