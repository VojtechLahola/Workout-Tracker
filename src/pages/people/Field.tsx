import { useId, useState, type InputHTMLAttributes } from 'react'
import styles from './Field.module.css'

/** A labeled input with an optional hint, and its error right below it. A password can be shown and hidden. */
export function Field({ label, hint, error, type, ...input }: { label: string; hint?: string; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const password = type === 'password'
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={password ? `${styles.box} ${styles.password}` : styles.box}>
        <input id={id} type={password && visible ? 'text' : type} aria-invalid={!!error} aria-describedby={describedBy || undefined}
          {...(password && { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false })} {...input} />
        {password && <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>}
      </div>
      {error && <p className={`error ${styles.error}`} role="alert" id={`${id}-error`}>{error}</p>}
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  )
}
