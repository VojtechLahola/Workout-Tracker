import { useState, type FormEvent } from 'react'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { monthName, todayKey } from '../lib/dates'
import { initial } from '../lib/format'
import { countWorkouts } from '../lib/progression'
import { THEMES } from '../lib/theme'
import { Confirm } from './people/Confirm'
import { Field } from './people/Field'
import styles from './Profile.module.css'

export default function Profile() {
  const { backend, email, profile, logs } = useApp()
  const logOut = useAction()
  return (
    <>
      <h1>Profile</h1>
      <section className="halves">
        <div className="card stack">
          <div className="row">
            <span className={`avatar ${styles.me}`} aria-hidden="true">{initial(profile.name)}</span>
            <div>
              <h2>{profile.name}</h2>
              <p className="muted">{email}</p>
            </div>
          </div>
          <NameForm />
          <div>
            <p className="kv"><span>Username</span><b>{profile.username}</b></p>
            <p className="kv"><span>Workouts done</span><b>{countWorkouts(logs)}</b></p>
            <p className="kv"><span>Member since</span><b>{monthName(todayKey(new Date(profile.createdAt)), true)}</b></p>
          </div>
          {logOut.error && <p className="error" role="alert">{logOut.error}</p>}
          <button className="secondary" disabled={logOut.busy} onClick={() => void logOut.run(() => backend.logOut())}>Log out</button>
        </div>
        <div className="stack">
          <ThemePicker />
          <ShareSwitch />
        </div>
      </section>
      <DeleteAccount />
    </>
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
      <h2>Color theme</h2>
      <p className="muted">Changes the colors for you only.</p>
      <div className={styles.themes}>
        {THEMES.map(({ id, name, colors }) => (
          <button key={id} className={styles.theme} aria-pressed={settings.theme === id} onClick={() => void run(() => backend.updateSettings(uid, { theme: id }))}>
            <span className={styles.preview} style={{ background: colors.bg }} aria-hidden="true">
              <i style={{ background: colors.ink }} /><i style={{ background: colors.muted }} /><i style={{ background: colors.accent }} />
            </span>
            {name}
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
          <b id="share-label">Friends can see my progress</b>
          <p className="muted" id="share-text">They see your workouts and best lifts.</p>
        </div>
        <button className={styles.switch} role="switch" aria-checked={profile.share} aria-labelledby="share-label" aria-describedby="share-text"
          onClick={() => void run(() => backend.updateProfile(uid, { share: !profile.share }))}><i /></button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

function DeleteAccount() {
  const { backend } = useApp()
  const { run, busy, error, setError } = useAction()
  const [password, setPassword] = useState('')
  const needsPassword = backend.kind !== 'local'
  const remove = () => {
    if (needsPassword && !password) return setError('Enter your password.')
    void run(() => backend.deleteAccount(password))
  }
  return (
    <Confirm label="Delete account" title="Delete your account?" text="Your profile, workouts, history and friends are deleted for good. This cannot be undone."
      busy={busy} error={error} onConfirm={remove}>
      {needsPassword && (
        <Field label="Password" type="password" autoComplete="current-password" autoFocus value={password}
          onChange={(e) => { setPassword(e.target.value); setError(null) }} />
      )}
    </Confirm>
  )
}
