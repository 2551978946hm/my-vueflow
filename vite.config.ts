import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => ({
  plugins: [tailwindcss(), vue()],
  root: mode === 'library' ? '.' : 'demo',
  server: { port: 5175 },
  build: mode === 'library' ? {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'my-vueflow',
      cssFileName: 'style',
    },
    rolldownOptions: { external: ['vue'] },
  } : {
    outDir: '../dist-demo',
    emptyOutDir: true,
  },
}))
