import { Link, Navigate, useParams } from 'react-router'
import { Back } from '../../components/Back'
import { useApp } from '../../data/app'
import { relativeDate, shortDate } from '../../lib/dates'
import { kg, setsLabel, weightLabel } from '../../lib/format'
import { comingLifts, gainOf, otherExercises, sinceText } from './lifts'
import { PickRow } from './PickRow'
import styles from './Progress.module.css'

/** Second step: the exercises of one workout, each with its next day and weight. */
export default function ProgressWorkout() {
  const { workoutId = '' } = useParams()
  const { catalog, plan, today, workout: find } = useApp()
  const workout = find(workoutId)
  if (!workout) return <Navigate to="/progress" replace />
  const next = plan.nextDay(workoutId)
  return (
    <>
      <section className="head">
        <Back to="/progress">All workouts</Back>
        <h1>{workout.name}</h1>
        {next
          ? <p className="muted">Next workout: {relativeDate(next.date, today)}. Choose an exercise to see its plan and graph.</p>
          : <p className="muted">This workout has no days yet. <Link className={styles.inline} to={`/build/${workoutId}`}>Choose its days</Link> to see what to lift.</p>}
      </section>
      <ul className="rows">
        {workout.items.map(({ exerciseId: id, sets, reps }) => {
          const exercise = catalog.get(id)
          const lift = comingLifts(plan, id, workoutId)[0]
          const gain = gainOf(plan.history(id))
          return (
            <PickRow key={id} to={`/progress/workout/${workoutId}/${id}`} picture={id} name={exercise?.name ?? 'Unknown exercise'}
              detail={setsLabel(lift?.item.sets ?? sets, lift?.item.reps ?? reps, exercise?.unit)}
              more={gain && gain.kg > 0 ? `+${kg(gain.kg)} kg since ${sinceText(gain.since, today)[0]}` : undefined}
              value={lift ? weightLabel(lift.item.weight) : 'No day yet'}
              note={lift && (
                <>
                  <span className="muted">{lift.day.date === today ? 'Today' : shortDate(lift.day.date)}</span>
                  {lift.item.increase > 0 && <span className="accent">Up {kg(lift.item.increase)} kg</span>}
                </>
              )} />
          )
        })}
      </ul>
    </>
  )
}

/** Exercises that were lifted before but are in no workout now. */
export function ProgressOther() {
  const { catalog, plan, workouts, logs } = useApp()
  const ids = otherExercises(workouts, logs)
  if (!ids.length) return <Navigate to="/progress" replace />
  return (
    <>
      <section className="head">
        <Back to="/progress">All workouts</Back>
        <h1>Other exercises</h1>
        <p className="muted">You have done these before, but they are not in any of your workouts now.</p>
      </section>
      <ul className="rows">
        {ids.map((id) => {
          const last = plan.history(id).at(-1)
          return (
            <PickRow key={id} to={`/progress/${id}`} picture={id} name={catalog.get(id)?.name ?? 'Unknown exercise'}
              detail={last ? `Last done ${shortDate(last.date)}` : ''} value={last ? weightLabel(last.weight) : ''} />
          )
        })}
      </ul>
    </>
  )
}
