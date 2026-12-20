import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/my-vueflow/playground/',
  plugins: [vue()],
  build: {
    outDir: '../docs/public/playground',
    emptyOutDir: true,
  },
})
