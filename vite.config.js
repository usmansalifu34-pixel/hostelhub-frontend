import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // Default names, used when .env doesn't set them. Setting them here makes
  // them work in both index.html (%VITE_APP_NAME%) and the React code.
  const env = loadEnv(mode, process.cwd())
  process.env.VITE_APP_NAME = env.VITE_APP_NAME || 'ElkaHub'
  process.env.VITE_HOSTEL_NAME = env.VITE_HOSTEL_NAME || 'El-Kanemi'

  return {
    plugins: [react()],
    build: { target: ['safari14', 'chrome80'] }, // older iPhones and Android phones
  }
})
