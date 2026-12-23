import { Link } from 'react-router'
import { useApp } from '../../data/app'
import { WEEKDAYS, relativeDate } from '../../lib/dates'
import { planned, toWorkout, type Answers } from './plan'
import css from './Welcome.module.css'

/** The end of the guide: what comes first, and the whole week. */
export function Done({ answers }: { answers: Answers }) {
  const { plan, today, settings, workouts, workout } = useApp()
  const first = planned(answers.plan)
    .flatMap((p) => plan.nextDay(toWorkout(p.template, answers, workouts).id) ?? [])
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0]
  return (
    <>
      <div className="head">
        <h1 tabIndex={-1}>Your plan is ready</h1>
        {first && <p>Your first workout is <b>{first.name}</b>, {relativeDate(first.date, today)}.</p>}
      </div>
      <div className={css.end}>
        {first && <Link className="primary" to={`/schedule/${first.date}`}>{first.date === today ? "Go to today's workout" : `See ${first.name}`}</Link>}
        {first?.date !== today && <Link className={first ? 'secondary' : 'primary'} to="/schedule">Go to my schedule</Link>}
      </div>
      <section className="card">
        <h2>Your week</h2>
        <ul className={css.week}>
          {WEEKDAYS.map((name, i) => {
            const planned = workout(settings.week[i] ?? undefined)
            return <li key={name} className="kv"><span className="muted">{name}</span>{planned ? <b>{planned.name}</b> : <span className="muted">Rest</span>}</li>
          })}
        </ul>
      </section>
      <p className="muted">You can change the exercises and days at any time under Workouts.</p>
    </>
  )
}
