import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the same build works at a subdomain and at /Workout-Tracker/.
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
})
