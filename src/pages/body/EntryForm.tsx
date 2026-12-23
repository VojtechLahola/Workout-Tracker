import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { Field } from '../people/Field'
import { MEASURES, SIZES, WEIGHT, dayText, isMeasuringDay, merge, pointsOf, readTyped, type Measure, type Typed } from './measures'
import styles from './Body.module.css'

/** The values of one day. Used for today, and in the history to edit an earlier day. */
export function EntryForm({ date, badDate, editing, onSaved, onCancel, children }: {
  date: string
  /** What is wrong with the date, shown when saving. */
  badDate?: () => void
  /** Editing a day of the history: every field is open, and the day can be deleted. */
  editing?: boolean
  onSaved: (message: string) => void
  onCancel?: () => void
  /** Between the weight and the sizes. */
  children?: ReactNode
}) {
  const { measurements, today, uid, backend } = useApp()
  const saved = measurements.find((m) => m.date === date)
  const [typed, setTyped] = useState<Typed>({})
  const [errors, setErrors] = useState<Typed>({})
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const save = useAction()
  const form = useRef<HTMLFormElement>(null)
  const sizesId = useId()
  const showSizes = editing || open

  const type = (key: Measure['key'], text: string) => {
    setTyped({ ...typed, [key]: text })
    setErrors({ ...errors, [key]: undefined })
    setAsking(false)
    onSaved('')
  }
  const finish = (message: string) => {
    setTyped({})
    setAsking(false)
    onSaved(message)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (save.busy) return
    const { changes, errors: wrong } = readTyped(typed)
    if (!Object.values(typed).some((t) => t.trim()) && !saved) wrong.weight = showSizes ? 'Fill in at least one value.' : 'Type your body weight first.'
    setErrors(wrong)
    const firstWrong = MEASURES.find((m) => wrong[m.key])
    if (firstWrong) {
      if (firstWrong !== WEIGHT) setOpen(true)
      // The field may only just have opened.
      setTimeout(() => form.current?.querySelector<HTMLInputElement>(`[name=${firstWrong.key}]`)?.focus())
      return
    }
    if (!isMeasuringDay(date, today)) return badDate?.()
    const next = merge(date, saved, changes)
    if (!next) return setAsking(true)
    if (await save.run(() => backend.saveMeasurement(uid, next))) finish(`Saved for ${date === today ? 'today' : dayText(date, today, true)}.`)
  }
  const remove = async () => {
    if (await save.run(() => backend.deleteMeasurement(uid, date))) finish(`Deleted ${dayText(date, today, true)}.`)
  }

  const field = (m: Measure) => {
    const last = editing ? undefined : pointsOf(measurements, m.key).findLast((p) => p.date < date)
    const value = saved?.[m.key]
    // Typing over a saved value shows what it replaces.
    const replaces = value !== undefined && typed[m.key] !== undefined && typed[m.key] !== String(value)
    const hint = replaces ? `Now saved: ${value} ${m.unit}` : last && `Last: ${last.value} ${m.unit}${m === WEIGHT ? ` on ${dayText(last.date, today, true)}` : ''}`
    return (
      <Field
        key={m.key} name={m.key} label={`${m.name} in ${m.unit}`} inputMode="decimal" autoComplete="off" maxLength={8}
        className={m === WEIGHT ? `num ${styles.big}` : 'num'} autoFocus={editing && m === WEIGHT}
        value={typed[m.key] ?? value ?? ''} onChange={(e) => type(m.key, e.target.value)}
        error={errors[m.key] ?? null} {...(hint && { hint })}
      />
    )
  }

  return (
    <form ref={form} className={styles.form} noValidate onSubmit={submit}>
      {field(WEIGHT)}
      {children}
      {!editing && (
        <button type="button" className="link" aria-expanded={open} aria-controls={sizesId} onClick={() => setOpen(!open)}>
          {open ? 'Hide measurements' : saved && SIZES.some((m) => saved[m.key]) ? 'Change measurements' : 'Add measurements'}
        </button>
      )}
      <div id={sizesId} className={styles.sizes} hidden={!showSizes}>
        {SIZES.map(field)}
        {!editing && <p className="muted small">Fill in only what you measured. Use the same spot each time.</p>}
      </div>
      {save.error && <p className="error" role="alert">{save.error}</p>}
      {asking ? (
        <div className={styles.ask} role="group" aria-label="Delete this day">
          <p><b>Delete every value of {dayText(date, today, true)}?</b> This cannot be undone.</p>
          <div className="row wrap">
            <button type="button" className={`primary ${styles.danger}`} disabled={save.busy} onClick={remove}>Delete this day</button>
            {/* Starts on the safe choice. Fields that were emptied get their value back. */}
            <button type="button" className="secondary" autoFocus onClick={() => { setTyped({}); setAsking(false) }}>Keep it</button>
          </div>
        </div>
      ) : (
        <div className="row wrap">
          <button className={editing ? 'secondary' : `primary ${styles.wide}`} disabled={save.busy}>{editing ? 'Save changes' : 'Save'}</button>
          {editing && <button type="button" className="link" onClick={onCancel}>Cancel</button>}
          {editing && <button type="button" className={`link ${styles.delete}`} onClick={() => setAsking(true)}>Delete this day</button>}
        </div>
      )}
    </form>
  )
}
