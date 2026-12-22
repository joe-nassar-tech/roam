import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/')) return 'three-renderer'
          if (id.includes('/@react-three/fiber/')) return 'fiber'
          if (id.includes('/react-dom/')) return 'react-dom'
        },
      },
    },
  },
})
