import { useState } from 'react'
import { useApp } from '../../data/app'
import styles from './OwnUsername.module.css'

/** Your username with a button to share it, or to copy it where the browser can't share. */
export function OwnUsername() {
  const { username } = useApp().profile
  const [message, setMessage] = useState('')
  const canShare = typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(username)
      setMessage('Copied.')
    } catch {
      setMessage('Copying is blocked here. Select the username and copy it yourself.')
    }
  }
  const share = async () => {
    try {
      await navigator.share({ text: `Add me on Nextload. My username is ${username}.`, url: location.origin + location.pathname })
    } catch (error) {
      // Closing the share menu is not a problem. Anything else: copy it instead.
      if ((error as Error).name !== 'AbortError') await copy()
    }
  }
  return (
    <div className={styles.own}>
      <p className="muted">Or send them your username</p>
      <div className="row">
        <b className={`grow ${styles.username}`}>{username}</b>
        <button className="secondary" onClick={() => void (canShare ? share() : copy())} aria-label={canShare ? 'Share username' : 'Copy username'}>{canShare ? 'Share' : 'Copy'}</button>
      </div>
      <p className="muted small" role="status">{message}</p>
    </div>
  )
}
