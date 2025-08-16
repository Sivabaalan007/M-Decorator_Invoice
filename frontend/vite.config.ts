import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Use relative base so the site works under GitHub Pages subpath (owner.github.io/repo/)
  base: './',
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true
  }
})
