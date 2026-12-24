import { setWeight } from '../../lib/progression'
import { bestsOf, type Best } from '../../lib/records'
import type { DateKey, Exercise, WorkoutLog } from '../../types'

export interface RecordRow {
  id: string
  name: string
  weight?: Best & { reps: number }
  oneRepMax?: Best
  /** Reps or seconds with body weight alone. Only when there is no weight. */
  reps?: Best
  /** The day of the newest of these. */
  date: DateKey
}

/** The best of every exercise, newest first. */
export function recordRows(logs: readonly WorkoutLog[], catalog: ReadonlyMap<string, Exercise>, today: DateKey): RecordRow[] {
  const past = logs.filter((l) => l.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1))
  const rows = [...bestsOf(past)].flatMap(([id, bests]): RecordRow[] => {
    const exercise = catalog.get(id)
    const name = exercise?.name ?? 'Unknown exercise'
    if (!bests.weight) return bests.reps ? [{ id, name, reps: bests.reps, date: bests.reps.date }] : []
    // The day the best weight was first done with the most reps, which can be later than the day it was first lifted.
    const { value, reps } = bests.weight
    const day = past.find((l) => l.entries[id]?.sets.some((s) => s.done && s.reps === reps && setWeight(l.entries[id]!, s) === value))
    const weight = { value, reps, date: day?.date ?? bests.weight.date }
    // One rep says nothing about how long something is held.
    const most = exercise?.unit === 'seconds' ? undefined : bests.oneRepMax
    return [{ id, name, weight, ...(most && { oneRepMax: most }), date: most && most.date > weight.date ? most.date : weight.date }]
  })
  return rows.sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name) : a.date < b.date ? 1 : -1))
}
