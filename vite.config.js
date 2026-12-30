import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // Default names, used when .env doesn't set them. Setting them here makes
  // them work in both index.html (%VITE_APP_NAME%) and the React code.
  const env = loadEnv(mode, process.cwd())
  const name = env.VITE_APP_NAME || 'ElkaHub'
  process.env.VITE_APP_NAME = name
  process.env.VITE_HOSTEL_NAME = env.VITE_HOSTEL_NAME || 'El-Kanemi'

  // How the description in index.html starts
  process.env.VITE_INTRO = env.VITE_SLOGAN ? `${name}: ${env.VITE_SLOGAN}. Connecting` : `${name}: connecting`

  // Each site only gets its own colours and tab icon.
  const jaja = env.VITE_THEME === 'jaja'
  const themeFile = fileURLToPath(new URL(`./src/themes/${jaja ? 'jaja' : 'default'}.css`, import.meta.url))

  // The theme-color tag uses the page backgrounds from that file: dark first, then light.
  const [dark, light] = readFileSync(themeFile, 'utf8').matchAll(/--bg: (#\w+)/g)
  process.env.VITE_DARK_BG = dark[1]
  process.env.VITE_LIGHT_BG = light[1]

  return {
    plugins: [react()],
    publicDir: jaja ? 'public-jaja' : 'public',
    resolve: { alias: { '#theme.css': themeFile } },
    build: { target: ['safari14', 'chrome80'] }, // older iPhones and Android phones
  }
})
