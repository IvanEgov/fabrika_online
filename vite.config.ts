import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: [
        '**/.vs/**',           // Игнорируем папку Visual Studio
        '**/.vscode/**',       // Игнорируем папку VS Code (на будущее)
        '**/node_modules/**',  // Стандарт
      ],
    },
  },
})