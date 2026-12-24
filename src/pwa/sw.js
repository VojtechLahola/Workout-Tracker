/* global BUILD */
// The service worker: lets the site open without a connection. vite.config.ts puts BUILD in front of this file and
// writes both to dist/sw.js. BUILD is { version, entry, files, pictures }.
//
// What is kept:
//  - app:   everything the site itself needs, saved at once for each version
//  - own:   pictures of the exercises in the user's own workouts
//  - seen:  the last pictures that were looked at
//  - fonts: from Google Fonts
// Everything else, such as Firebase, goes straight to the network and never passes through here.

const APP = 'nextload-app-'
const CACHES = { app: APP + BUILD.version, own: `nextload-own-${BUILD.pictures}`, seen: `nextload-seen-${BUILD.pictures}`, fonts: 'nextload-fonts' }
const MAX_SEEN = 400 // about 10 MB
const MAX_OWN = 300
const MAX_FONTS = 20
/** How long a page may take to load before the saved one is shown, in milliseconds. */
const PATIENCE = 2500

/** Address of the site, ending in a slash. */
const HOME = self.registration.scope
const PICTURES = `${HOME}exercises/img/`
const address = (file) => new URL(file, HOME).href

/** The page that was opened last is from a newer version than this worker. */
let behind = false

const find = (request, cacheName) => caches.match(request, { cacheName, ignoreVary: true })
const isNewest = async (res) => (await res.clone().text()).includes(BUILD.entry)

async function trim(cache, max) {
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)))
}

// ---------- Versions ----------

/** Saves all files of this version. When one fails, the browser throws this worker away and tries again later. */
async function install() {
  const cache = await caches.open(CACHES.app)
  try {
    await Promise.all(BUILD.files.map(async (file) => {
      // Names in assets/ change with their contents, so a copy the last version saved is still right.
      const hashed = file.startsWith('assets/')
      const res = (hashed && (await find(address(file)))) || (await fetch(address(file), { cache: hashed ? 'default' : 'no-cache' }))
      if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`)
      if (file === './' && !(await isNewest(res))) throw new Error('The server still sends the page of another version')
      await cache.put(address(file), res)
    }))
  } catch (error) {
    await caches.delete(CACHES.app)
    throw error
  }
}

async function activate() {
  const names = (await caches.keys()).filter((name) => name.startsWith('nextload-') && !Object.values(CACHES).includes(name))
  // The version before this one stays: a tab that is still open may need its files, and the server no longer has them.
  const before = names.filter((name) => name.startsWith(APP)).at(-1)
  await Promise.all(names.filter((name) => name !== before).map((name) => caches.delete(name)))
  await self.clients.claim()
}

// ---------- Requests ----------

/** Network first, so people get new versions. The saved page when that fails or takes too long. */
async function page(request) {
  const stop = new AbortController()
  const network = fetch(request, { cache: 'no-cache', signal: stop.signal }).then(async (res) => ({ res, newer: res.ok && !(await isNewest(res)) }))
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE))
  const first = await Promise.race([network.catch(() => undefined), late])
  if (first && (first.res.ok || first.res.type === 'opaqueredirect')) {
    behind = first.newer
    return first.res
  }
  behind = false
  const saved = await find(HOME, CACHES.app)
  if (!saved) return (await network).res
  // A request left hanging would hold up the next one for the same page.
  stop.abort()
  return saved
}

/** Exercise data. Saved copy first, except when the page is newer than the copy. */
async function data(request) {
  const saved = await find(request, CACHES.app)
  if (saved && !behind) return saved
  const res = await fetch(request).catch((error) => { if (!saved) throw error })
  return res?.ok ? res : saved ?? res
}

async function fetchAndKeep(event, cacheName, max) {
  const res = await fetch(event.request)
  if (res.ok) {
    const copy = res.clone()
    event.waitUntil(caches.open(cacheName).then(async (cache) => {
      await cache.put(event.request, copy)
      await trim(cache, max)
    }))
  }
  return res
}

const picture = async (event) =>
  (await find(event.request, CACHES.own)) ?? (await find(event.request, CACHES.seen)) ?? fetchAndKeep(event, CACHES.seen, MAX_SEEN)

const font = async (event) => (await find(event.request, CACHES.fonts)) ?? fetchAndKeep(event, CACHES.fonts, MAX_FONTS)

/** The answer to a request, or undefined to leave it alone. */
function answer(event) {
  const { request } = event
  if (request.method !== 'GET') return undefined
  const url = request.url.split(/[?#]/)[0]
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url)) return font(event)
  if (!url.startsWith(HOME)) return undefined
  if (request.mode === 'navigate') return url === HOME || url === address('index.html') ? page(request) : undefined
  if (url.startsWith(PICTURES)) return picture(event)
  // Any version may have it, see activate().
  if (url.startsWith(address('assets/'))) return find(request).then((saved) => saved ?? fetch(request))
  if (BUILD.files.some((file) => address(file) === url)) return data(request)
  return undefined
}

// ---------- Messages from the page (src/pwa/worker.ts) ----------

/** Keeps exactly these pictures, one download at a time. */
async function keepOwn(urls) {
  const wanted = urls.filter((url) => url.startsWith(PICTURES)).slice(0, MAX_OWN)
  const cache = await caches.open(CACHES.own)
  for (const { url } of await cache.keys()) if (!wanted.includes(url)) await cache.delete(url)
  for (const url of wanted) {
    if (await cache.match(url, { ignoreVary: true })) continue
    const res = (await find(url, CACHES.seen)) ?? (await fetch(url))
    if (res.ok) await cache.put(url, res)
  }
}

/** On the first visit the fonts load before this worker can see them, so the page names them afterwards. */
async function keepFonts(urls) {
  const cache = await caches.open(CACHES.fonts)
  for (const url of urls) if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url)
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(activate()))
self.addEventListener('fetch', (event) => {
  const response = answer(event)
  if (response) event.respondWith(response)
})
self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {}
  if (type === 'entry') event.ports[0].postMessage(BUILD.entry)
  if (type === 'takeOver') self.skipWaiting()
  // Without a connection these stop, and go on at the next visit.
  if (type === 'pictures') event.waitUntil(keepOwn(urls).catch(() => {}))
  if (type === 'fonts') event.waitUntil(keepFonts(urls).catch(() => {}))
})
