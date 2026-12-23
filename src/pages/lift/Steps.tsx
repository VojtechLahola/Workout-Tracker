import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import type { PlannedDay } from '../../lib/progression'
import type { WorkoutLog } from '../../types'
import css from './Steps.module.css'

/** Where you are in the workout: one piece for each exercise, filled as its sets are done. */
export function Steps({ day, index, log }: { day: PlannedDay; index: number; log: WorkoutLog | undefined }) {
  const { catalog } = useApp()
  const nameOf = (id: string) => catalog.get(id)?.name ?? 'Unknown exercise'
  const arrow = (to: number, label: string, icon: 'left' | 'right') => {
    const target = day.exercises[to]
    return target
      ? <Link className="square" to={`/lift/${day.date}/${target.exerciseId}`} aria-label={`${label}: ${nameOf(target.exerciseId)}`}><Icon name={icon} /></Link>
      : <button className="square" aria-label={label} disabled><Icon name={icon} /></button>
  }
  return (
    <nav className={css.steps} aria-label="Exercises in this workout">
      {arrow(index - 1, 'Previous exercise', 'left')}
      <ol>
        {day.exercises.map((e, i) => {
          const sets = log?.entries[e.exerciseId]?.sets ?? []
          const done = sets.filter((s) => s.done).length
          return (
            <li key={e.exerciseId}>
              <Link to={`/lift/${day.date}/${e.exerciseId}`} aria-current={i === index ? 'step' : undefined} title={nameOf(e.exerciseId)}
                aria-label={`${nameOf(e.exerciseId)}, ${done} of ${sets.length || e.sets} sets done`}>
                <span><i style={{ width: `${sets.length ? (done / sets.length) * 100 : 0}%` }} /></span>
              </Link>
            </li>
          )
        })}
      </ol>
      {arrow(index + 1, 'Next exercise', 'right')}
    </nav>
  )
}
