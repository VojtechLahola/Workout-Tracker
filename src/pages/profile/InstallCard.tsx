import { deviceOf, install, useCanInstall, useInstalled } from '../../pwa/install'
import styles from '../Profile.module.css'

const STEPS = {
  iphone: ['Tap Share in your browser.', 'Choose Add to Home Screen.', 'Tap Add.'],
  phone: ['Open the menu of your browser.', 'Choose Add to Home screen or Install.'],
  computer: [`Open ${location.host} on your phone and log in.`, 'Go to Profile and follow the steps there.'],
}

/** How to get an icon for Nextload on the home screen. Gone once it is there. */
export function InstallCard() {
  const installed = useInstalled()
  const canInstall = useCanInstall()
  if (installed) return null
  const device = deviceOf(navigator)
  return (
    <div className="card stack">
      <div>
        <h3>Put Nextload on your phone</h3>
        <p className="muted">It opens like an app, also without a connection.</p>
      </div>
      {(device === 'computer' || !canInstall) && <ol className={styles.steps}>{STEPS[device].map((step) => <li key={step}>{step}</li>)}</ol>}
      {canInstall && <button className="secondary" onClick={() => void install()}>{device === 'computer' ? 'Install on this computer' : 'Install Nextload'}</button>}
    </div>
  )
}
