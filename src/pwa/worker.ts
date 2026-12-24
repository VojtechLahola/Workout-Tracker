import { useSyncExternalStore } from 'react'

/** 'new': a newer version is ready. 'broken': a part of the site did not load, usually because a new version replaced it. */
export type Notice = 'new' | 'broken' | null

let notice: Notice = null
const listeners = new Set<() => void>()
const show = (next: Notice) => { notice = next; listeners.forEach((l) => l()) }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const useNotice = () => useSyncExternalStore(subscribe, () => notice)

const HOUR = 3_600_000
let registration: ServiceWorkerRegistration | undefined

/** Asks a worker which script its version of the site starts with. */
const entryOf = (worker: ServiceWorker) => new Promise<string>((resolve) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = (e) => resolve(e.data as string)
  worker.postMessage({ type: 'entry' }, [port2])
})

/** When this page already is the version of the worker, the worker can start. Otherwise the user decides when to reload. */
async function compare(worker: ServiceWorker) {
  const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src ?? ''
  if (!mine.endsWith(`/${await entryOf(worker)}`)) show('new')
  else if (worker.state === 'installed') worker.postMessage({ type: 'takeOver' })
}

async function register() {
  const { serviceWorker } = navigator
  // Set by a worker that took over in another tab, or by the very first one.
  serviceWorker.addEventListener('controllerchange', () => { if (serviceWorker.controller) void compare(serviceWorker.controller) })

  const reg = registration = await serviceWorker.register('./sw.js', { updateViaCache: 'none' })
  const follow = (worker: ServiceWorker | null) => worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && reg.active) void compare(worker)
  })
  follow(reg.installing)
  reg.addEventListener('updatefound', () => follow(reg.installing))
  if (reg.waiting) void compare(reg.waiting)

  // The site can stay open for days, so look for a new version when someone comes back to it.
  let checked = Date.now()
  const check = () => {
    if (document.hidden || Date.now() - checked < HOUR) return
    checked = Date.now()
    reg.update().catch(() => { /* offline: next time */ })
  }
  document.addEventListener('visibilitychange', check)
  setInterval(check, HOUR / 4)

  // On the first visit the fonts load before the worker sees them. It only downloads what it does not have yet.
  new PerformanceObserver((list) => {
    const fonts = list.getEntries().map((entry) => entry.name).filter((url) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url))
    if (fonts.length) void tellWorker('fonts', fonts)
  }).observe({ type: 'resource', buffered: true })
}

/** Gives the active worker a list of files to keep. Does nothing when there is no worker, as in development. */
export async function tellWorker(type: 'pictures' | 'fonts', urls: string[]) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const { active } = await navigator.serviceWorker.ready
  active?.postMessage({ type, urls })
}

/** Call once, when the site starts. */
export function startWorker() {
  if (!import.meta.env.PROD) return
  addEventListener('vite:preloadError', () => show('broken'))
  if (!('serviceWorker' in navigator)) return
  const start = () => { register().catch((error: unknown) => console.warn('The site will not work offline', error)) }
  if (document.readyState === 'complete') start()
  else addEventListener('load', start, { once: true })
}

/** Reloads into the newest version. Only ever called by a tap: a workout must not disappear from the screen by itself. */
export function reloadSite() {
  const reload = () => location.reload()
  const waiting = registration?.waiting
  if (!waiting) return reload()
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
  setTimeout(reload, 3000)
  waiting.postMessage({ type: 'takeOver' })
}
