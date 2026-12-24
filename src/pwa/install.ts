import { useSyncExternalStore } from 'react'

/** Chrome, Edge and Samsung Internet offer this. TypeScript does not know it. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

const standalone = matchMedia('(display-mode: standalone)')
let offer: InstallEvent | null = null
let installed = standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

// The offer comes once, soon after the site opens, so main.tsx loads this file right away.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallEvent; changed() })
addEventListener('appinstalled', () => { installed = true; offer = null; changed() })
standalone.addEventListener('change', (e) => { installed ||= e.matches; changed() })

export const useInstalled = () => useSyncExternalStore(subscribe, () => installed)
export const useCanInstall = () => useSyncExternalStore(subscribe, () => offer !== null)
/** Opens the question of the browser. An offer works only once. */
export async function install() {
  const event = offer
  offer = null
  changed()
  await event?.prompt()
}

export type Device = 'iphone' | 'phone' | 'computer'
export function deviceOf({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): Device {
  // An iPad says it is a Mac, but Macs have no touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iphone'
  return /Android|Mobile/.test(userAgent) ? 'phone' : 'computer'
}
