import type { DateKey, LoggedExercise, WorkoutLog } from '../types'
import { setWeight } from './progression'

/** The most weight for one rep, guessed from a set (Epley). With many reps the guess is poor, so those give none. */
export const oneRepMax = (weight: number, reps: number): number | undefined =>
  weight > 0 && reps >= 1 && reps <= 12 ? (reps === 1 ? weight : weight * (1 + reps / 30)) : undefined

export interface Best<T = number> {
  value: T
  date: DateKey
}
/** The best an exercise ever was. Each date is the first day the value was reached. Absent when there is none. */
export interface Bests {
  weight?: Best & { reps: number }
  oneRepMax?: Best
  /** Most reps or seconds in one set, only for sets with body weight alone. */
  reps?: Best
}

function better(bests: Bests, date: DateKey, entry: LoggedExercise): Bests {
  const next = { ...bests }
  for (const set of entry.sets) {
    if (!set.done || set.reps < 1) continue
    const weight = setWeight(entry, set)
    const most = oneRepMax(weight, set.reps)
    if (weight > 0 && (!next.weight || weight > next.weight.value || (weight === next.weight.value && set.reps > next.weight.reps))) {
      next.weight = { value: weight, reps: set.reps, date: weight === next.weight?.value ? next.weight.date : date }
    }
    if (most !== undefined && most > (next.oneRepMax?.value ?? 0) + 1e-9) next.oneRepMax = { value: most, date }
    if (weight === 0 && set.reps > (next.reps?.value ?? 0)) next.reps = { value: set.reps, date }
  }
  return next
}

/** Best lifts of every exercise, only from days before `before` when it is given. */
export function bestsOf(logs: readonly WorkoutLog[], before?: DateKey): Map<string, Bests> {
  const all = new Map<string, Bests>()
  for (const log of [...logs].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (before && log.date >= before) break
    for (const [id, entry] of Object.entries(log.entries)) {
      const bests = better(all.get(id) ?? {}, log.date, entry)
      if (Object.keys(bests).length) all.set(id, bests)
    }
  }
  return all
}

/** What an entry improved. The first time someone does an exercise sets no record, because there is nothing to beat. */
export function newRecords(before: Bests | undefined, entry: LoggedExercise | undefined): ('weight' | 'oneRepMax' | 'reps')[] {
  if (!before || !entry) return []
  const now = better(before, '', entry)
  return (['weight', 'oneRepMax', 'reps'] as const).filter((kind) => before[kind] && now[kind]!.value > before[kind]!.value + 1e-9)
}
