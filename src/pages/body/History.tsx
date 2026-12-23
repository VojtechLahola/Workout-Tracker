import { useRef, useState } from 'react'
import { useApp } from '../../data/app'
import { kg, plural } from '../../lib/format'
import type { DateKey, Measurement } from '../../types'
import { EntryForm } from './EntryForm'
import { SIZES, dayText } from './measures'
import styles from './Body.module.css'

const FIRST = 7
const MORE = 30

const sizesText = (m: Measurement) => SIZES.flatMap(({ key, name }) => (m[key] === undefined ? [] : [`${name} ${kg(m[key])} cm`])).join(', ')

/** Every day with values, newest first. A day opens in place to edit or delete it. */
export function History() {
  const { measurements, today } = useApp()
  const [count, setCount] = useState(FIRST)
  const [editing, setEditing] = useState<DateKey | null>(null)
  const [message, setMessage] = useState('')
  const card = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const close = (date: DateKey, text = '') => {
    setEditing(null)
    setMessage(text)
    // The row is back after the next render. A deleted day has none.
    setTimeout(() => (card.current?.querySelector<HTMLElement>(`[data-date="${date}"]`) ?? title.current)?.focus())
  }
  const hidden = measurements.length - count
  return (
    <section className={`card ${styles.history}`} ref={card}>
      <div className={styles.top}>
        <h2 ref={title} tabIndex={-1}>History</h2>
        <span className="muted">{plural(measurements.length, 'day')}</span>
      </div>
      <p className="muted" role="status">{message}</p>
      <ul>
        {measurements.toReversed().slice(0, count).map((m) => {
          const day = dayText(m.date, today, true)
          const sizes = sizesText(m)
          return (
            <li key={m.date}>
              {editing === m.date ? (
                <>
                  <h3>{day}</h3>
                  <EntryForm editing date={m.date} onSaved={(text) => text && close(m.date, text)} onCancel={() => close(m.date)} />
                </>
              ) : (
                <div className={styles.day}>
                  <span>{m.date === today ? 'Today' : day}</span>
                  <b className="num">{m.weight === undefined ? '' : `${kg(m.weight)} kg`}</b>
                  <button className="link" data-date={m.date} aria-label={`Edit ${day}`} onClick={() => { setMessage(''); setEditing(m.date) }}>Edit</button>
                  {sizes && <span className={`muted ${styles.parts}`}>{sizes}</span>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {hidden > 0 && <button className="link" onClick={() => setCount(count + MORE)}>Show {Math.min(hidden, MORE)} more</button>}
    </section>
  )
}
