import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { monthName, todayKey } from '../lib/dates'
import { weightLabel } from '../lib/format'
import { countWorkouts } from '../lib/progression'
import { THEMES } from '../lib/theme'
import { DeleteAccount } from './people/DeleteAccount'
import { Field } from './people/Field'
import { heaviestLifts } from './people/friendStats'
import { PhotoButton } from './people/PhotoButton'
import { DownloadCard } from './profile/DownloadCard'
import { InstallCard } from './profile/InstallCard'
import styles from './Profile.module.css'

export default function Profile() {
  const { admin, profile } = useApp()
  return (
    <>
      <section className={`row ${styles.head}`}>
        <Avatar of={profile} className={styles.me} />
        <div>
          <h1>{profile.name}</h1>
          <p className="muted">{profile.username}</p>
          <p className="muted">Member since {monthName(todayKey(new Date(profile.createdAt)), true)}</p>
          <PhotoButton />
        </div>
      </section>
      <Summary />
      {admin && (
        <section className={`card row wrap ${styles.admin}`}>
          <div className="grow"><h2>Admin</h2><p className="muted">Find, rename and block people.</p></div>
          <Link className="secondary" to="/admin">Manage people</Link>
        </section>
      )}
      <section className="stack">
        <h2>Settings</h2>
        <div className="halves">
          <div className="stack"><Account /><ShareSwitch /></div>
          <ThemePicker />
        </div>
        <div className="halves"><InstallCard /><DownloadCard /></div>
        <Link className="link" to="/welcome" state={{ from: '/profile' }}>Show the guide</Link>
      </section>
      <DeleteAccount />
    </>
  )
}

/** Workouts done and the three heaviest lifts. */
function Summary() {
  const { catalog, logs } = useApp()
  const done = countWorkouts(logs)
  const best = heaviestLifts(logs).filter((lift) => catalog.has(lift.id)).slice(0, 3)
  if (!done) {
    return (
      <section className="card">
        <h2>No workouts done yet</h2>
        <p className={`muted ${styles.below}`}>After your first one, you see your number of workouts and your best lifts here.</p>
      </section>
    )
  }
  return (
    <section className={`card ${styles.summary}`}>
      <div className={styles.done}><b className="num">{done}</b><span className="muted">{done === 1 ? 'workout done' : 'workouts done'}</span></div>
      {best.length > 0 && (
        <div>
          <h2>Best lifts</h2>
          <ul className={styles.lifts}>
            {best.map(({ id, weight }) => <li key={id}><b className="num">{weightLabel(weight)}</b><span className="muted">{catalog.get(id)!.name}</span></li>)}
          </ul>
        </div>
      )}
    </section>
  )
}

function Account() {
  const { backend, email } = useApp()
  const { run, busy, error } = useAction()
  return (
    <div className="card stack">
      <h3>Account</h3>
      <NameForm />
      <div>
        <p className="muted small">Email</p>
        <p>{email}</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="secondary" disabled={busy} onClick={() => void run(() => backend.logOut())}>Log out</button>
    </div>
  )
}

function NameForm() {
  const { backend, uid, profile } = useApp()
  const { run, busy, error, setError } = useAction()
  /** What is being typed. Null: show the saved name. */
  const [draft, setDraft] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const name = (draft ?? profile.name).trim()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!name) return setError('Enter your name.')
    if (await run(() => backend.updateProfile(uid, { name }))) {
      setDraft(null)
      setSaved(true)
    }
  }
  return (
    <form noValidate onSubmit={(e) => void save(e)}>
      <div className={styles.name}>
        <Field label="Name" autoComplete="name" maxLength={30} value={draft ?? profile.name} error={error}
          onChange={(e) => { setDraft(e.target.value); setSaved(false); setError(null) }} />
        <button className="secondary" disabled={busy || name === profile.name}>Save</button>
      </div>
      <p className="muted small" role="status">{saved && 'Name saved.'}</p>
    </form>
  )
}

function ThemePicker() {
  const { backend, uid, settings } = useApp()
  const { run, error } = useAction()
  return (
    <div className="card">
      <h3>Color theme</h3>
      <p className="muted">Changes the colors for you only.</p>
      <div className={styles.themes}>
        {THEMES.map(({ id, name, colors }) => (
          <button key={id} className={styles.theme} aria-pressed={settings.theme === id} onClick={() => void run(() => backend.updateSettings(uid, { theme: id }))}>
            <span className={styles.preview} style={{ background: colors.bg }} aria-hidden="true">
              <i style={{ background: colors.ink }} /><i style={{ background: colors.muted }} /><i style={{ background: colors.accent }} />
            </span>
            <span className={styles.themeName}>{name}{settings.theme === id && <Icon name="check" />}</span>
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

function ShareSwitch() {
  const { backend, uid, profile } = useApp()
  const { run, error } = useAction()
  return (
    <div className="card">
      <div className="row">
        <div className="grow">
          <h3 id="share-label">Friends can see my progress</h3>
          <p className="muted" id="share-text">They see your workouts and best lifts.</p>
        </div>
        <button className={styles.switch} role="switch" aria-checked={profile.share} aria-labelledby="share-label" aria-describedby="share-text"
          onClick={() => void run(() => backend.updateProfile(uid, { share: !profile.share }))}><i /></button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
