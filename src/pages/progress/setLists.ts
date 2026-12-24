import { kg } from '../../lib/format'
import { isLifted, setWeight, topWeight } from '../../lib/progression'
import { oneRepMax } from '../../lib/records'
import type { DateKey, Exercise, LoggedExercise, WorkoutLog } from '../../types'

type Unit = Exercise['unit']

export interface ExerciseDay {
  date: DateKey
  entry: LoggedExercise
  /** Heaviest set in kg. */
  weight: number
  /** Most reps or seconds in one set. */
  best: number
  /** Kilograms of all sets together: weight times reps. */
  total: number
  /** Absent when no set says anything about it. */
  oneRepMax?: number
}

const doneSets = (entry: LoggedExercise) => entry.sets.filter((s) => s.done)

/** Weight times reps of every finished set. Holds have seconds and no reps, so they add nothing. */
export const kgLifted = (entry: LoggedExercise, unit: Unit = 'reps') =>
  unit === 'seconds' ? 0 : doneSets(entry).reduce((sum, s) => sum + setWeight(entry, s) * s.reps, 0)

/** Every day an exercise was done, oldest first. */
export function exerciseDays(logs: readonly WorkoutLog[], id: string, today: DateKey, unit: Unit = 'reps'): ExerciseDay[] {
  return logs
    .filter((l) => l.date <= today && isLifted(l.entries[id]))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map(({ date, entries }) => {
      const entry = entries[id]!
      const most = unit === 'seconds' ? 0 : Math.max(0, ...doneSets(entry).map((s) => oneRepMax(setWeight(entry, s), s.reps) ?? 0))
      return { date, entry, weight: topWeight(entry), best: Math.max(...doneSets(entry).map((s) => s.reps)), total: kgLifted(entry, unit), ...(most && { oneRepMax: most }) }
    })
}

/** The finished sets in order, with sets of one weight next to each other on one line: "80 kg for 6, 6, 5 reps". */
export function setLines(entry: LoggedExercise, unit: Unit = 'reps'): string[] {
  const groups: { weight: number; reps: number[] }[] = []
  for (const set of doneSets(entry)) {
    const weight = setWeight(entry, set)
    const last = groups.at(-1)
    if (last?.weight === weight) last.reps.push(set.reps)
    else groups.push({ weight, reps: [set.reps] })
  }
  return groups.map(({ weight, reps }) => `${weight ? `${kg(weight)} kg for ` : ''}${reps.join(', ')} ${amountWord(reps.at(-1)!, unit)}`)
}

const amountWord = (n: number, unit: Unit) => (n === 1 ? unit.slice(0, -1) : unit)
/** "8 reps" or "1 second" */
export const amount = (n: number, unit: Unit = 'reps') => `${n} ${amountWord(n, unit)}`
