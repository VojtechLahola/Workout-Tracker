import { useRef, useState, type ReactNode } from 'react'
import styles from './Confirm.module.css'

/** A quiet button that opens a question on the page before something is removed for good. */
export function Confirm({ label, title, text, busy, error, onConfirm, children }: {
  label: string
  title: string
  text: string
  busy: boolean
  error: string | null
  onConfirm: () => void
  /** Extra fields between the text and the buttons. */
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => { setOpen(false); trigger.current?.focus() }
  return (
    <section>
      <button ref={trigger} className={`link ${styles.quiet}`} aria-expanded={open} onClick={() => setOpen(!open)}>{label}</button>
      {open && (
        <form className={`card stack ${styles.panel}`} noValidate onSubmit={(e) => { e.preventDefault(); onConfirm() }}>
          <div>
            <h2>{title}</h2>
            <p className={`muted ${styles.text}`}>{text}</p>
          </div>
          {children}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row wrap">
            <button className={`primary ${styles.danger}`} disabled={busy}>{label}</button>
            {/* Starts on the safe choice, unless there is a field to fill in. */}
            <button type="button" className="secondary" onClick={close} autoFocus={!children}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  )
}
