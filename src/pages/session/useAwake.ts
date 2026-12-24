import { useEffect } from 'react'

/** Keeps the screen on while `active`. The browser lets go when the page is hidden, so it is asked again after that. */
export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let gone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (gone) void lock.release()
      } catch { /* not allowed, for example with a low battery */ }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}) }
  }, [active])
}
