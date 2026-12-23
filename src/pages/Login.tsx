import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Picture } from '../components/Picture'
import { Footer } from '../components/Shell'
import { useAction } from '../components/useAction'
import { useBackend } from '../data/app'
import { USERNAME, cleanUsername } from '../data/backend'
import { OFFENSIVE, isOffensive } from '../lib/names'
import styles from './Login.module.css'
import { Field } from './people/Field'

const PICTURES = ['bench-press', 'ohp', 'incline-db-press', 'cable-fly', 'tricep-pushdown', 'squat', 'deadlift', 'barbell-row', 'lat-pulldown']

type Errors = Partial<Record<'name' | 'username' | 'email' | 'password', string>>
const emailError = (email: string) => (/^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter your email address, for example name@example.com.')

export default function Login({ mode }: { mode: 'login' | 'signup' }) {
  const backend = useBackend()
  const { run, busy, error, setError } = useAction()
  const [errors, setErrors] = useState<Errors>({})
  const [resetSent, setResetSent] = useState(false)
  const joining = mode === 'signup'
  const local = backend.kind === 'local'

  /** Shows the errors and moves to the first one. True when there are none. */
  const check = (form: HTMLFormElement, found: Errors) => {
    setErrors(found)
    setError(null)
    setResetSent(false)
    const first = Object.entries(found).find(([, message]) => message)?.[0]
    if (first) (form.elements.namedItem(first) as HTMLInputElement).focus()
    return !first
  }
  const read = (form: HTMLFormElement) => {
    const data = new FormData(form)
    const text = (key: string) => String(data.get(key) ?? '')
    return { name: text('name').trim(), username: cleanUsername(text('username')), email: text('email').trim(), password: text('password') }
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = read(e.currentTarget)
    const { name, username, email, password } = input
    const found: Errors = {
      name: joining && !name ? 'Enter your name.' : joining && isOffensive(name) ? OFFENSIVE : undefined,
      username: joining && !USERNAME.test(username) ? 'Use 3 to 20 letters, digits or underscores.' : joining && isOffensive(username) ? OFFENSIVE : undefined,
      email: emailError(email),
      password: !password ? 'Enter a password.' : joining && !local && password.length < 8 ? 'Use 8 or more characters.' : undefined,
    }
    if (check(e.currentTarget, found)) void run(() => (joining ? backend.signUp(input) : backend.logIn(email, password)))
  }

  const sendReset = async (form: HTMLFormElement) => {
    const { email } = read(form)
    if (check(form, { email: emailError(email) }) && await run(() => backend.sendPasswordReset(email))) setResetSent(true)
  }

  const field = (name: keyof Errors) => ({ name, error: errors[name], onChange: () => { if (errors[name]) setErrors({ ...errors, [name]: undefined }) } })

  return (
    <main className="page">
      <section className={styles.login}>
        <div>
          <p className={styles.brand}>Nextload</p>
          <h1>{joining ? 'Create an account' : 'Log in'}</h1>
          <p className={`muted ${styles.intro}`}>{joining ? 'Plan your week and know what to lift.' : 'Open your workouts and pick up where you left off.'}</p>
          <form className={styles.form} noValidate onSubmit={submit}>
            {joining && <Field label="Name" autoComplete="name" maxLength={30} {...field('name')} />}
            {joining && <Field label="Username" hint="Friends find you by it. Letters, digits and underscores." autoComplete="off" autoCapitalize="none" spellCheck={false} {...field('username')} />}
            <Field label="Email" type="email" autoComplete={joining ? 'email' : 'username'} placeholder="name@example.com" {...field('email')} />
            <Field label="Password" type="password" hint={joining && !local ? '8 or more characters.' : undefined} autoComplete={joining ? 'new-password' : 'current-password'} {...field('password')} />
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={busy}>{joining ? 'Create account' : 'Log in'}</button>
            {!joining && (
              <div>
                <button type="button" className="link" disabled={busy} onClick={(e) => void sendReset(e.currentTarget.form!)}>Forgot your password?</button>
                <p role="status">{resetSent && 'If there is an account for that address, a reset link is on its way.'}</p>
              </div>
            )}
          </form>
          <p className={styles.other}>
            {joining ? 'Already have an account?' : 'New here?'} <Link className="link" to={joining ? '/login' : '/signup'}>{joining ? 'Log in' : 'Create an account'}</Link>
          </p>
          {local && <p className="muted small">Accounts are not connected yet. Everything stays in this browser, so any password works.</p>}
        </div>
        <div className={styles.pictures}>{PICTURES.map((id) => <Picture key={id} id={id} />)}</div>
      </section>
      <Footer />
    </main>
  )
}
