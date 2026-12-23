import { Link, Navigate, useParams } from 'react-router'
import { Back } from '../../components/Back'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import type { Workout } from '../../types'
import { ComingDays, NextLift } from './NextLift'
import { comingLifts, neighbors, otherExercises } from './lifts'
import { Results } from './Results'
import styles from './Progress.module.css'

/** Last step: one exercise, with the next lift first, then the coming days and the graph. */
export default function ProgressExercise() {
  const { workoutId, exerciseId: id = '' } = useParams()
  const { catalog, plan, workouts, logs, workout: find } = useApp()
  const opened = workoutId ? find(workoutId) : undefined
  // Links from other pages name no workout, so the way back is a workout that has this exercise.
  const home = opened ?? workouts.find((w) => w.items.some((i) => i.exerciseId === id))
  const isOther = !home && otherExercises(workouts, logs).includes(id)
  if (!catalog.has(id) && !home && !isOther) return <Navigate to="/progress" replace />

  const coming = comingLifts(plan, id)
  const next = (opened && comingLifts(plan, id, opened.id)[0]) ?? coming[0]
  const others = coming.filter((l) => l.day.date !== next?.day.date).slice(0, 6)
  return (
    <>
      <section className="head">
        <div className={styles.top}>
          <Back to={home ? `/progress/workout/${home.id}` : isOther ? '/progress/other' : '/progress'}>
            {home ? home.name : isOther ? 'Other exercises' : 'All workouts'}
          </Back>
          {home && <Stepper workout={home} id={id} />}
        </div>
        <h1>{catalog.get(id)?.name ?? 'Unknown exercise'}</h1>
      </section>
      <NextLift id={id} lift={next} soonest={coming[0]} home={home} />
      {others.length > 0 && <ComingDays id={id} lifts={others} />}
      <Results key={id} id={id} />
    </>
  )
}

/** To the exercise before or after this one in the same workout. */
function Stepper({ workout, id }: { workout: Workout; id: string }) {
  const { catalog } = useApp()
  const { index, count, previous, next } = neighbors(workout, id)
  if (index < 0 || count < 2) return null
  const step = (to: string | undefined, word: string, icon: 'left' | 'right') => (to
    ? <Link className="square" to={`/progress/workout/${workout.id}/${to}`} aria-label={`${word} exercise: ${catalog.get(to)?.name ?? 'Unknown exercise'}`}><Icon name={icon} /></Link>
    : <span className={`square ${styles.off}`} aria-hidden="true"><Icon name={icon} /></span>)
  return (
    <nav className={styles.stepper} aria-label={`Exercises in ${workout.name}`}>
      {step(previous, 'Previous', 'left')}
      <span className="muted num">{index + 1} of {count}</span>
      {step(next, 'Next', 'right')}
    </nav>
  )
}
