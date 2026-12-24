import styles from './bar.module.css'
import { reloadSite, useNotice } from './worker'

/** Says that a new version is ready, or that a part of the site is missing. */
export function UpdateBar() {
  const notice = useNotice()
  return (
    <div role="status">
      {notice && (
        <div className={styles.bar}>
          <div>
            <p>{notice === 'new' ? 'New version ready' : 'A part of Nextload did not load.'}</p>
            <button className="link" onClick={reloadSite}>Reload</button>
          </div>
        </div>
      )}
    </div>
  )
}
