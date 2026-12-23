import { Fragment } from 'react'
import { Link } from 'react-router'
import { useApp } from '../../data/app'
import { mondayOf, shortDate } from '../../lib/dates'
import { kg, plural, weightLabel } from '../../lib/format'
import { WEEKS, biggestGains, calendar, trainingDays, weeksInARow } from './overview'
import styles from './Overview.module.css'

/** A look back below the list of workouts. */
export function Overview() {
  const { logs, today } = useApp()
  const trained = trainingDays(logs, today)
  if (!trained.size) {
    return (
      <section className="card">
        <h2>Your training days</h2>
        <p className={`muted ${styles.text}`}>Finish your first exercise and a calendar of your workouts starts here.</p>
      </section>
    )
  }
  return (
    <div className={`halves ${styles.overview}`}>
      <TrainingDays trained={trained} />
      <Gains />
    </div>
  )
}

function TrainingDays({ trained }: { trained: ReadonlyMap<string, string> }) {
  const { today } = useApp()
  const weeks = calendar(trained, today)
  const thisWeek = [...trained.keys()].filter((d) => d >= mondayOf(today)).length
  const total = weeks.flatMap((w) => w.days).filter((d) => d.name !== undefined).length
  const row = weeksInARow(trained, today)
  return (
    <section className="card">
      <h2>Your training days</h2>
      <p className={`muted ${styles.text}`}>
        {thisWeek ? plural(thisWeek, 'workout') : 'No workouts'} this week, {total} in the last {WEEKS} weeks.
        {row > 1 && ` You have trained ${row} weeks in a row.`}
      </p>
      {/* The text above says the same for screen readers. */}
      <div className={styles.calendar} aria-hidden="true">
        <span />
        {['Mon', '', 'Wed', '', 'Fri', '', ''].map((day, i) => <span key={i} className={styles.weekday}>{day}</span>)}
        {weeks.map(({ month, days }) => (
          <Fragment key={days[0]!.date}>
            <span className={styles.month}>{month}</span>
            {Array.from({ length: 7 }, (_, i) => {
              const day = days[i]
              if (!day) return <span key={i} />
              const look = [styles.day, day.name !== undefined && styles.done, day.date === today && styles.today]
              return <i key={i} className={look.filter(Boolean).join(' ')} title={`${shortDate(day.date)}: ${day.name ?? 'no workout'}`} />
            })}
          </Fragment>
        ))}
      </div>
    </section>
  )
}

function Gains() {
  const { catalog, logs, plan } = useApp()
  const gains = biggestGains(plan, logs)
  return (
    <section className="card">
      <h2>Biggest gains</h2>
      {gains.length ? (
        <ul className={styles.gains}>
          {gains.map(({ id, from, to, kg: gain }) => (
            <li key={id}>
              <Link to={`/progress/${id}`}>
                <span><b>{catalog.get(id)?.name ?? 'Unknown exercise'}</b><span className="muted">{from ? kg(from) : weightLabel(from)} to {kg(to)} kg</span></span>
                <b className="accent num">+{kg(gain)} kg</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className={`muted ${styles.text}`}>No weight has gone up yet. Finish every rep in three workouts in a row and the next one gets heavier.</p>}
    </section>
  )
}
