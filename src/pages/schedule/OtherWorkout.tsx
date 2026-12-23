import { useState } from 'react'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { plural } from '../../lib/format'
import type { Workout } from '../../types'
import { aboutTime, chooseToday, isStarted } from './day'
import css from './OtherWorkout.module.css'

const SHOWN = 4

/** Saves a workout as today's workout. Finished sets are never thrown away: then the exercises are added. */
export function useDoToday(onChosen: () => void) {
  const { uid, backend, plan, today, logFor } = useApp()
  const save = useAction()
  const log = logFor(today)
  const logWith = (workout: Workout) => chooseToday(workout, plan.days.get(today), log, today)
  return {
    /** True when today is already started. */
    adding: isStarted(log),
    possible: (workout: Workout) => logWith(workout) !== null,
    choose: async (workout: Workout) => {
      const next = logWith(workout)
      if (next && await save.run(() => backend.saveLog(uid, next))) onChosen()
    },
    busy: save.busy,
    error: save.error,
  }
}

/** The user's workouts, each with a button to do it today. `first` is the id of the most likely one. */
export function OtherWorkout({ first, onChosen }: { first?: string | undefined; onChosen: () => void }) {
  const { workouts } = useApp()
  const { adding, possible, choose, busy, error } = useDoToday(onChosen)
  const [all, setAll] = useState(false)
  const options = workouts.filter(possible).sort((a, b) => Number(b.id === first) - Number(a.id === first))
  return (
    <>
      <ul className={css.options}>
        {(all ? options : options.slice(0, SHOWN)).map((w) => (
          <li key={w.id}>
            <button disabled={busy} onClick={() => choose(w)}>
              <Picture id={w.items[0]!.exerciseId} />
              <span>
                <b>{w.name}</b>
                <span className="muted small">{plural(w.items.length, 'exercise')}, {aboutTime(w.items.reduce((n, i) => n + i.sets, 0), w.items.length)}</span>
              </span>
              <span className="accent">{adding ? 'Add' : 'Do today'}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && options.length > SHOWN && <button className="link" onClick={() => setAll(true)}>Show all {options.length} workouts</button>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}
