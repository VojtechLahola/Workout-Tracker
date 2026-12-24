import { Link } from 'react-router'
import { useApp } from '../../data/app'
import { shortDate } from '../../lib/dates'
import { plural } from '../../lib/format'
import { BodyLink } from '../body/BodyLink'
import { byNextDay, otherExercises } from './lifts'
import { MonthCard } from './MonthCard'
import { MuscleCard } from './MuscleCard'
import { Overview } from './Overview'
import { PickRow } from './PickRow'
import { LatestRecords } from './Records'
import styles from './Progress.module.css'

/** First step: choose one of your workouts. */
export default function Progress() {
  const { catalog, plan, workouts, logs, today } = useApp()
  const others = otherExercises(workouts, logs)
  if (!workouts.length && !others.length) {
    return (
      <>
        <h1>Progress</h1>
        <section className="card stack">
          <h2>Your weights will appear here</h2>
          <p className="muted">Build a workout and choose its days. You will see what to lift on each day, and a graph of what you have lifted.</p>
          <div><Link className="primary" to="/build">Build a workout</Link></div>
        </section>
        <BodyLink />
      </>
    )
  }
  const pictureOf = (ids: string[]) => ids.find((id) => catalog.has(id))
  return (
    <>
      <section className="head">
        <h1>Progress</h1>
        <p className="muted">Choose a workout to see what to lift next.</p>
      </section>
      <ul className="rows">
        {byNextDay(plan, workouts).map(({ workout: { id, name, items }, next }) => (
          <PickRow key={id} to={`/progress/workout/${id}`} picture={pictureOf(items.map((i) => i.exerciseId))} name={name}
            detail={plural(items.length, 'exercise')} value={!next ? 'No days yet' : next.date === today ? 'Today' : shortDate(next.date)} />
        ))}
        {others.length > 0 && (
          <PickRow to="/progress/other" picture={pictureOf(others)} name="Other exercises" detail="Not in a workout now" value={plural(others.length, 'exercise')} />
        )}
      </ul>
      <div className={`halves ${styles.cards}`}>
        <MuscleCard />
        <MonthCard />
      </div>
      <Overview />
      <LatestRecords />
      <BodyLink />
    </>
  )
}
