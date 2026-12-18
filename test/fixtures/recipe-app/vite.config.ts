import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Every built URL starts at the root (/assets/...), so a nested route such as /tickets/42 loads the same files.
  base: '/',
  plugins: [react(), tailwindcss()],
  // The kit's colours are light-dark(): keep it. An older CSS target rewrites it, and dark mode breaks.
  build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
})
