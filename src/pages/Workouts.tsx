import { Link } from 'react-router'
import { Picture } from '../components/Picture'
import { useApp } from '../data/app'
import { WEEKDAYS, shortDate } from '../lib/dates'
import { plural } from '../lib/format'
import type { Workout } from '../types'
import css from './Workouts.module.css'

export default function Workouts() {
  const { workouts } = useApp()
  if (!workouts.length) {
    return (
      <>
        <h1>Your workouts</h1>
        <section className={`card stack ${css.empty}`}>
          <h2>Build your first workout</h2>
          <p className="muted">Choose exercises by their pictures and pick the days you train. Your schedule then shows how much to lift each time.</p>
          <Link className="primary" to="/build">Build a workout</Link>
        </section>
      </>
    )
  }
  return (
    <>
      <section className="row wrap">
        <h1 className="grow">Your workouts</h1>
        <Link className="primary" to="/build">New workout</Link>
      </section>
      <section className={css.cards}>{workouts.map((w) => <WorkoutCard key={w.id} workout={w} />)}</section>
    </>
  )
}

function WorkoutCard({ workout: { id, name, items } }: { workout: Workout }) {
  const { catalog, plan, settings, today } = useApp()
  const next = plan.nextDay(id)
  const days = WEEKDAYS.filter((_, i) => settings.week[i] === id)
  const known = items.filter((i) => catalog.has(i.exerciseId)).map((i) => i.exerciseId)
  const [first, second] = known
  return (
    <article className={`card ${css.workout}`}>
      <div className={css.pictures}>
        {first && <Picture id={first} />}
        {second && <Picture id={second} />}
        {/* A single exercise fills the second place with its other pose. */}
        {first && !second && catalog.get(first)?.poses === 2 && <Picture id={first} pose="start" />}
      </div>
      <div>
        <h2>{name}</h2>
        <p>{plural(items.length, 'exercise')}</p>
        <p className="muted">{days.length ? `Every ${days.join(', ')}` : 'Not planned on any day yet'}</p>
      </div>
      <div className={`row ${css.actions}`}>
        {next && <Link className="primary grow" to={`/schedule/${next.date}`}>Open, {next.date === today ? 'today' : shortDate(next.date)}</Link>}
        <Link className="secondary" to={`/build/${id}`} aria-label={days.length ? `Edit ${name}` : `Plan days for ${name}`}>{days.length ? 'Edit' : 'Plan days'}</Link>
      </div>
    </article>
  )
}
