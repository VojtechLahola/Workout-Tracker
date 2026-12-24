import { useSyncExternalStore } from 'react'
import styles from '../pwa/bar.module.css'

function subscribe(listener: () => void) {
  addEventListener('online', listener)
  addEventListener('offline', listener)
  return () => { removeEventListener('online', listener); removeEventListener('offline', listener) }
}

/** A quiet line while the device has no connection. */
export function Offline() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  return (
    <div role="status">
      {!online && <div className={styles.bar}><div><p>No connection.<span className={styles.sets}> Your sets are saved on this device and sent later.</span></p></div></div>}
    </div>
  )
}
