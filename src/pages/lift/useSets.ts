import { useRef } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { changeSet, editEntry } from '../../lib/logEdit'
import { emptyEntry, setWeight, type PlannedExercise } from '../../lib/progression'
import type { DateKey, LoggedExercise, WorkoutLog } from '../../types'
import { isFirstTime, weightOn } from '../schedule/reason'
import { typeWeight, weightsOf, type Before } from './sets'
import type { useLog } from './useLog'

/** The sets of one exercise on one day, and the ways to change them. */
export function useSets(planned: PlannedExercise, date: DateKey, log: WorkoutLog | undefined, update: ReturnType<typeof useLog>['update']) {
  const app = useApp()
  const saveStart = useAction()
  const id = planned.exerciseId
  const exercise = app.catalog.get(id)
  const entry = log?.entries[id] ?? emptyEntry(planned)
  /** Null when the user still has to choose a weight. */
  const weight = weightOn(app, planned, log)
  const first = isFirstTime(app.plan, id, date)
  const unit = exercise?.unit ?? 'reps'
  const step = exercise?.step ?? 2.5

  /** Gives back the log after the change. */
  const change = (edit: (entry: LoggedExercise) => LoggedExercise) => {
    let after: WorkoutLog | undefined
    update((l) => (after = editEntry(l, planned, edit)))
    return after
  }
  const now = (every: boolean): Before => ({ weights: weightsOf(entry), every: every || weight === null })
  const before = useRef<Before>(undefined)
  const changeWeight = (index: number, value: number, from: Before) => {
    const used = change((e) => typeWeight(e, from, index, value))?.entries[id]?.weight
    // The first weight ever used is also the start weight, so it is kept when the exercise is not finished on this day.
    if (first && used && used !== app.settings.startWeights[id]) void saveStart.run(() => app.backend.updateSettings(app.uid, { startWeights: { ...app.settings.startWeights, [id]: used } }))
  }
  const weightOf = (index: number) => (weight === null ? null : setWeight(entry, entry.sets[index]!))
  // A typed weight can be lighter than one step. Lowering it then does nothing.
  const stepped = (index: number, by: -1 | 1) => {
    const old = weightOf(index) ?? 0
    return by === 1 ? Math.min(999, old + step) : Math.max(exercise?.weighted ? Math.min(step, old) : 0, old - step)
  }
  const bigStep = unit === 'seconds' ? 5 : 1

  return {
    exercise, entry, sets: entry.sets, weight, first, unit, change, weightOf, error: saveStart.error,
    /** What <NumberField> needs for the weight of one set. With `every`, all sets with that weight change. */
    weightField: (index: number, every = false) => ({
      value: weightOf(index), decimal: true, min: exercise?.weighted ? 0.01 : 0,
      onStart: () => { before.current = now(every) },
      onType: (value: number) => changeWeight(index, value, before.current ?? now(every)),
      onUndo: () => { if (before.current) changeWeight(index, before.current.weights[index] ?? 0, before.current) },
    }),
    weightStepper: (index: number, every = false) => ({
      down: !!weightOf(index) && stepped(index, -1) !== weightOf(index), up: stepped(index, 1) !== weightOf(index),
      onStep: (by: -1 | 1) => changeWeight(index, stepped(index, by), now(every)),
    }),
    repsField: (index: number) => ({ value: entry.sets[index]!.reps, onType: (reps: number) => { change((e) => changeSet(e, index, { reps })) } }),
    repsStepper: (index: number) => ({
      down: entry.sets[index]!.reps > 0, up: entry.sets[index]!.reps < 999,
      onStep: (by: -1 | 1) => { change((e) => changeSet(e, index, { reps: e.sets[index]!.reps + by * bigStep })) },
    }),
    tick: (index: number) => change((e) => changeSet(e, index, { done: !e.sets[index]!.done })),
  }
}
