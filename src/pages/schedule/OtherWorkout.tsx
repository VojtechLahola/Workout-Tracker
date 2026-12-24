import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { weekdayIndex } from '../../lib/dates'
import { plural } from '../../lib/format'
import { emptyLog } from '../../lib/progression'
import type { DateKey, Workout } from '../../types'
import { aboutTime, chooseToday, isStarted } from './day'
import { Freestyle } from './Freestyle'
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
  const { workouts, today } = useApp()
  const { adding, possible, choose, busy, error } = useDoToday(onChosen)
  return (
    <>
      <Options workouts={workouts.filter(possible)} first={first} action={adding ? 'Add' : 'Do today'} busy={busy} onChoose={(w) => void choose(w)} />
      {!adding && <Freestyle date={today} />}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

/** Choose what was done on a day in the past. The sets are ticked off on the next page. */
export function LogPast({ date }: { date: DateKey }) {
  const { uid, backend, settings, workouts } = useApp()
  const { run, busy, error } = useAction()
  const navigate = useNavigate()
  const choose = async (workout: Workout) => {
    if (await run(() => backend.saveLog(uid, emptyLog(date, workout)))) void navigate(`/workout/${date}`)
  }
  return (
    <>
      <Options workouts={workouts.filter((w) => w.items.length)} first={settings.week[weekdayIndex(date)]} action="Log" busy={busy} onChoose={(w) => void choose(w)} />
      <Freestyle date={date} />
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

function Options({ workouts, first, action, busy, onChoose }: {
  workouts: Workout[]
  first?: string | null | undefined
  /** What a button does, shown at its end. */
  action: string
  busy: boolean
  onChoose: (workout: Workout) => void
}) {
  const [all, setAll] = useState(false)
  if (!workouts.length) return null
  const options = [...workouts].sort((a, b) => Number(b.id === first) - Number(a.id === first))
  return (
    <>
      <ul className={css.options}>
        {(all ? options : options.slice(0, SHOWN)).map((w) => (
          <li key={w.id}>
            <button disabled={busy} onClick={() => onChoose(w)}>
              <Picture id={w.items[0]!.exerciseId} />
              <span>
                <b>{w.name}</b>
                <span className="muted small">{plural(w.items.length, 'exercise')}, {aboutTime(w.items.reduce((n, i) => n + i.sets, 0), w.items.length)}</span>
              </span>
              <span className="accent">{action}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && options.length > SHOWN && <button className="link" onClick={() => setAll(true)}>Show all {options.length} workouts</button>}
    </>
  )
}
