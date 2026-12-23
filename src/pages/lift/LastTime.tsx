import { Link } from 'react-router'
import { useApp } from '../../data/app'
import { relativeDate } from '../../lib/dates'
import { kg } from '../../lib/format'
import type { DateKey, Exercise } from '../../types'
import { lastTime } from './history'
import css from './LastTime.module.css'

/** What was lifted the time before `date`. */
export function LastTime({ id, exercise, date }: { id: string; exercise: Exercise | undefined; date: DateKey }) {
  const { logs, today } = useApp()
  const last = lastTime(logs, id, date)
  const when = last && relativeDate(last.date, today)
  const unit = exercise?.unit ?? 'reps'
  return (
    <section className="card">
      <div className={css.title}>
        <h2>{date < today ? 'The time before' : 'Last time'}</h2>
        {when && <span className="muted">{when[0]!.toUpperCase()}{when.slice(1)}</span>}
      </div>
      {last ? (
        <div className={css.lifted}>
          <strong className="num">{last.entry.weight ? <>{kg(last.entry.weight)} <small>kg</small></> : 'Body weight'}</strong>
          <ol aria-label={`${unit === 'reps' ? 'Reps' : 'Seconds'} in each set`}>
            {last.entry.sets.map((s, i) => <li key={i} className={`num ${s.done ? '' : css.missed}`}>{s.done ? s.reps : <span aria-label="Not done">–</span>}</li>)}
          </ol>
          <span className="muted">{unit}</span>
        </div>
      ) : <p className={`muted ${css.none}`}>{date < today ? 'Nothing before this day.' : 'Nothing yet. After your first set, it shows here the next time.'}</p>}
      {exercise && <Link className={`link ${css.link}`} to={`/progress/${id}`}>See progress</Link>}
    </section>
  )
}
