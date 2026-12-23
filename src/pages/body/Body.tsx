import { useState } from 'react'
import { Back } from '../../components/Back'
import { useApp } from '../../data/app'
import { Field } from '../people/Field'
import { EntryForm } from './EntryForm'
import { History } from './History'
import { Trend } from './Trend'
import { isMeasuringDay } from './measures'
import styles from './Body.module.css'

/** Body weight and sizes. Only their owner ever sees them. */
export default function Body() {
  const { measurements } = useApp()
  return (
    <>
      <section className="head">
        <Back to="/progress">Progress</Back>
        <h1>Body weight and measurements</h1>
        <p className="muted">Only you can see this page. Friends never see it.</p>
      </section>
      <div className={styles.layout}>
        <NewEntry />
        <Trend />
        {measurements.length > 0 && <History />}
      </div>
    </>
  )
}

function NewEntry() {
  const { today } = useApp()
  // Null is today, also after midnight.
  const [date, setDate] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const day = date ?? today
  const choose = (value: string | null) => { setDate(value); setDateError(null); setMessage('') }

  return (
    <section className="card">
      <div className={styles.top}>
        <h2>{date === null ? 'Today' : 'Another day'}</h2>
        <button className="link" onClick={() => choose(date === null ? today : null)}>{date === null ? 'Choose another day' : 'Back to today'}</button>
      </div>
      {date !== null && (
        <div className={styles.date}>
          <Field label="Day" type="date" min="2000-01-01" max={today} value={date} autoFocus error={dateError} onChange={(e) => choose(e.target.value)} />
        </div>
      )}
      <EntryForm
        date={day} onSaved={setMessage}
        badDate={() => setDateError(isMeasuringDay(day, '9999-12-31') ? 'You cannot save a day in the future.' : 'Choose today or an earlier day.')}
      />
      <p className={styles.saved} role="status">{message}</p>
    </section>
  )
}
