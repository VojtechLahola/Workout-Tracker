import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const HOME = 'https://example.com/Workout-Tracker/'

/** Runs the service worker with a fake browser, and tells whether it answers a request itself. */
function answers(url: string, options: { method?: string; mode?: string } = {}) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = { registration: { scope: HOME }, addEventListener: (type: string, fn: (event: unknown) => void) => { listeners[type] = fn } }
  const build = { version: '1', entry: 'assets/index-1.js', files: ['./', 'assets/index-1.js', 'exercises/catalog.json'], pictures: '1' }
  const caches = { match: async () => new Response('saved') }
  new Function('self', 'BUILD', 'caches', 'fetch', readFileSync('src/pwa/sw.js', 'utf8'))(self, build, caches, async () => new Response(''))
  let answered = false
  listeners.fetch!({ request: { url: new URL(url, HOME).href, method: 'GET', mode: 'cors', ...options }, respondWith: () => { answered = true }, waitUntil: () => {} })
  return answered
}

it('answers for the site, its pictures and its fonts', () => {
  expect(answers('./', { mode: 'navigate' })).toBe(true)
  expect(answers('./?source=home', { mode: 'navigate' })).toBe(true)
  expect(answers('assets/index-1.js')).toBe(true)
  expect(answers('exercises/catalog.json')).toBe(true)
  expect(answers('exercises/img/squat-main.webp')).toBe(true)
  expect(answers('https://fonts.googleapis.com/css2?family=Hanken+Grotesk')).toBe(true)
  expect(answers('https://fonts.gstatic.com/s/font.woff2')).toBe(true)
})

it('never touches Firebase, other sites or anything that is sent', () => {
  expect(answers('https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel')).toBe(false)
  expect(answers('https://identitytoolkit.googleapis.com/v1/accounts:lookup', { method: 'POST' })).toBe(false)
  expect(answers('https://securetoken.googleapis.com/v1/token')).toBe(false)
  expect(answers('https://example.com/another-site/', { mode: 'navigate' })).toBe(false)
  expect(answers('./', { method: 'POST' })).toBe(false)
})
