import type { DateKey, LoggedExercise, WorkoutLog } from '../../types'
import { isDone, type PlannedExercise } from '../../lib/progression'

/** The last day before `date` on which at least one set of this exercise was done. */
export function lastTime(logs: readonly WorkoutLog[], id: string, date: DateKey): { date: DateKey; entry: LoggedExercise } | undefined {
  let last: WorkoutLog | undefined
  for (const log of logs) {
    if (log.date < date && (!last || log.date > last.date) && log.entries[id]?.sets.some((s) => s.done)) last = log
  }
  return last && { date: last.date, entry: last.entries[id]! }
}

/** The exercise to go to after this one: the first unfinished one that follows, then one that was skipped earlier. */
export function nextUnfinished(exercises: readonly PlannedExercise[], index: number, log: WorkoutLog | undefined): PlannedExercise | undefined {
  return [...exercises.slice(index + 1), ...exercises.slice(0, index)].find((e) => !isDone(log?.entries[e.exerciseId]))
}
