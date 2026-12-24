import { useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import { dayMonth, monthName } from '../../lib/dates'
import { kg, plural } from '../../lib/format'
import { duration, firstDay, monthOf, monthsOf, periods, recapOf } from './monthRecap'
import styles from './Cards.module.css'

/** One month next to the one before it. Nothing before the first workout. */
export function MonthCard() {
  const { logs, catalog, today } = useApp()
  const months = useMemo(() => monthsOf(logs, today), [logs, today])
  /** How many months back. */
  const [back, setBack] = useState(0)
  const month = months.at(-1 - back) ?? monthOf(today)
  const { now, before, period } = useMemo(() => {
    const period = periods(month, today)
    return { now: recapOf(logs, catalog, period.now), before: recapOf(logs, catalog, period.before), period }
  }, [logs, catalog, month, today])

  const current = back === 0
  const name = monthName(firstDay(month), month.slice(0, 4) !== today.slice(0, 4))
  const last = monthName(period.before.from)
  const { from, to } = period.before
  const facts: { name: string; now: string; before: string; about?: string }[] = [
    { name: 'Workouts', now: kg(now.workouts), before: kg(before.workouts) },
    { name: 'Sets', now: kg(now.sets), before: kg(before.sets) },
    { name: 'Total lifted', now: `${kg(Math.round(now.lifted))} kg`, before: `${kg(Math.round(before.lifted))} kg` },
    { name: 'Records set', now: kg(now.records), before: kg(before.records) },
    // Workouts filled in on a later day have no time.
    ...(now.timed || before.timed ? [{
      name: 'Time trained', now: now.timed ? duration(now.minutes) : 'Not known', before: before.timed ? duration(before.minutes) : 'not known',
      ...(now.timed > 0 && now.timed < now.workouts && { about: `Known for ${now.timed} of ${now.workouts} workouts` }),
    }] : []),
  ]
  if (!months.length) return null
  return (
    <section className="card">
      <div className={styles.monthTop}>
        <h2 aria-live="polite">{current ? `${name} so far` : name}</h2>
        {months.length > 1 && (
          <div className={styles.switch}>
            <button className="square" aria-label="Month before" disabled={back >= months.length - 1} onClick={() => setBack(back + 1)}><Icon name="left" /></button>
            <button className="square" aria-label="Month after" disabled={current} onClick={() => setBack(back - 1)}><Icon name="right" /></button>
          </div>
        )}
      </div>
      {!now.workouts && !before.workouts ? (
        <p className={`muted ${styles.text}`}>{current ? 'No workouts yet this month.' : 'No workouts in this month or the one before.'}</p>
      ) : (
        <>
          <p className={`muted ${styles.text}`}>
            {!before.workouts ? `${plural(now.workouts, 'workout')}, and none in ${last} to compare with.`
              : current ? `Compared with ${from === to ? dayMonth(from) : `1 to ${dayMonth(to)}`}.` : `Compared with ${last}.`}
          </p>
          <dl className={styles.month}>
            {facts.map((f) => (
              <div key={f.name}>
                <dt>{f.name}{f.about && <span>{f.about}</span>}</dt>
                <dd className="num"><b>{f.now}</b>{before.workouts > 0 && <span className="muted">{f.before} in {last}</span>}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  )
}
