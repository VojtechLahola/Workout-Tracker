import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { emptyLog, isDone } from '../../lib/progression'
import type { Workout, WorkoutLog } from '../../types'
import { More } from './More'

/** The most exercises firestore.rules allows in one log. */
const MAX_ITEMS = 40

const started = (log: WorkoutLog | undefined): log is WorkoutLog => !!log && Object.values(log.entries).some((e) => e.sets.some((s) => s.done))
const missingFrom = (log: WorkoutLog, workout: Workout) => workout.items.filter((i) => !log.items.some((x) => x.exerciseId === i.exerciseId))

/** Adds the exercises that are not in the log yet. Everything already in the log stays. */
function addTo(log: WorkoutLog, workout: Workout): WorkoutLog {
  const name = `${log.name} and ${workout.name}`
  return { ...log, name: name.length <= 60 ? name : log.name, items: [...log.items, ...missingFrom(log, workout)] }
}

/** Lets the user do another saved workout today. Finished sets are never thrown away. */
export function OtherWorkout({ onChosen }: { onChosen: () => void }) {
  const { uid, backend, workouts, plan, today, logFor } = useApp()
  const save = useAction()
  const day = plan.days.get(today)
  const log = logFor(today)
  const add = started(log)
  const fits = (log: WorkoutLog, extra: number) => extra > 0 && log.items.length + extra <= MAX_ITEMS
  const options = workouts.filter((w) => (add ? fits(log, missingFrom(log, w).length) : w.items.length > 0 && w.id !== day?.workoutId))
  if (!options.length) return null

  const choose = async (workout: Workout) => {
    if (await save.run(() => backend.saveLog(uid, add ? addTo(log, workout) : emptyLog(today, workout)))) onChosen()
  }
  const allDone = !!log && log.items.every((i) => isDone(log.entries[i.exerciseId]))
  return (
    <More key={`${day?.workoutId}-${options.length}`} title={!day ? 'Work out today anyway' : allDone ? 'Do more today' : 'Do another workout today'}>
      <p className="muted">
        {add ? 'The exercises are added to today, and the sets you finished stay.' : day ? `This replaces ${day.name}, only for today.` : 'Only for today.'} Your weekly plan does not change.
      </p>
      <div className="row wrap" style={{ marginTop: 12 }}>
        {options.map((w) => <button key={w.id} className="secondary" onClick={() => choose(w)}>{add ? `Add ${w.name}` : w.name}</button>)}
      </div>
      {save.error && <p className="error" role="alert">{save.error}</p>}
    </More>
  )
}
