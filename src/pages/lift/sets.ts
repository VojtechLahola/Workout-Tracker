import { changeSet, tidy } from '../../lib/logEdit'
import { setWeight } from '../../lib/progression'
import type { LoggedExercise } from '../../types'

/** What an exercise weighed when someone started to type, so every key they press starts from there. */
export interface Before {
  weights: number[]
  /** Every set with this weight changes with it, before it and finished ones too. */
  every: boolean
}

export const weightsOf = (entry: LoggedExercise) => entry.sets.map((s) => setWeight(entry, s))

/** Changes the weight of one set. Later sets that are not done and had the same weight follow, or `every` set with it. Reps and ticks stay as they are now. */
export function typeWeight(entry: LoggedExercise, before: Before, index: number, weight: number): LoggedExercise {
  const start = before.weights.length === entry.sets.length ? { ...entry, sets: entry.sets.map((s, i) => ({ ...s, weight: before.weights[i]! })) } : entry
  if (!before.every) return changeSet(start, index, { weight })
  const old = setWeight(start, start.sets[index]!)
  return tidy({ ...start, sets: start.sets.map((s) => ({ ...s, weight: setWeight(start, s) === old ? weight : setWeight(start, s) })) })
}

/** "60 kg: 8, 8, 7", or "60 kg: 8, 8; 62.5 kg: 6". Sets that were not done are left out. */
export function setsText(entry: LoggedExercise, unit: 'reps' | 'seconds', kg: (weight: number) => string): string {
  const runs: { weight: number; reps: number[] }[] = []
  for (const s of entry.sets.filter((x) => x.done)) {
    const weight = setWeight(entry, s)
    if (runs.at(-1)?.weight === weight) runs.at(-1)!.reps.push(s.reps)
    else runs.push({ weight, reps: [s.reps] })
  }
  return runs.map((r) => (r.weight ? `${kg(r.weight)}\u00a0kg: ${r.reps.join(', ')}` : `${r.reps.join(', ')} ${unit}`)).join('; ')
}
