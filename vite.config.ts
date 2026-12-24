import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const hash = (...parts: (string | Uint8Array)[]) => {
  const sum = createHash('sha256')
  parts.forEach((part) => sum.update(part))
  return sum.digest('hex').slice(0, 12)
}

/** Writes sw.js, which is src/pwa/sw.js with the list of files of this build in front. */
function serviceWorker(): Plugin {
  return {
    name: 'nextload-service-worker',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const read = (file: string) => readFileSync(join(dir!, file))
      const entry = Object.values(bundle).find((file) => file.type === 'chunk' && file.isEntry)!.fileName
      const assets = Object.keys(bundle).filter((file) => file.startsWith('assets/')).sort()
      const others = ['icon.svg', 'exercises/catalog.json', 'exercises/details.json']
      const source = readFileSync('src/pwa/sw.js', 'utf8')
      const build = {
        version: hash(source, ...['index.html', ...assets, ...others].flatMap((file) => [file, read(file)])),
        entry,
        // "./" is index.html, by the address people open.
        files: ['./', ...assets, ...others],
        // Changes when "npm run exercises" gets a new set of pictures.
        pictures: hash(read('exercises/stamp.txt')),
      }
      writeFileSync(join(dir!, 'sw.js'), `const BUILD = ${JSON.stringify(build)}\n${source}`)
    },
  }
}

export default defineConfig({
  // Relative paths, so the same build works at a subdomain and at /Workout-Tracker/.
  base: './',
  plugins: [react(), serviceWorker()],
  test: { include: ['src/**/*.test.ts'] },
})
