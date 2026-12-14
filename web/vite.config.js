import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api calls from the browser are forwarded to Flask on port 5000 (no CORS needed)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:5000' } },
})
