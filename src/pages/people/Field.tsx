import { useId, type InputHTMLAttributes } from 'react'
import styles from './Field.module.css'

/** A labeled input with an optional hint, and its error right below it. */
export function Field({ label, hint, error, ...input }: { label: string; hint?: string; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} {...input} />
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {error && <p className={`error ${styles.error}`} role="alert" id={`${id}-error`}>{error}</p>}
    </div>
  )
}
