import { joinSupersets, supersets } from '../../../lib/logEdit'
import type { Exercise, WorkoutItem, WorkoutLog } from '../../../types'

const SECONDS_PER_REP = 4
const between = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value))

/** A new exercise with the usual sets. */
export const newItem = (exercise: Exercise): WorkoutItem => ({ exerciseId: exercise.id, sets: 3, reps: exercise.unit === 'seconds' ? 30 : 8 })

/** Another exercise with the same sets. Reps become seconds, or the other way around, when it is counted differently. */
export function replacement(item: WorkoutItem, from: Exercise['unit'], to: Exercise): WorkoutItem {
  const reps = from === to.unit ? item.reps
    : to.unit === 'seconds' ? between(10, Math.round((item.reps * SECONDS_PER_REP) / 5) * 5, 120)
    : between(3, Math.round(item.reps / SECONDS_PER_REP), 30)
  return { exerciseId: to.id, sets: item.sets, reps }
}

/** Sets that would be lost when the exercise is swapped or removed. */
export const setsDone = (log: WorkoutLog | undefined, id: string) => log?.entries[id]?.sets.filter((s) => s.done).length ?? 0

/** Moves an exercise one place. Supersets stay together: in one, exercises trade places, and at its edge the whole superset moves. Null when it cannot move. */
export function movedItems(items: readonly WorkoutItem[], id: string, by: -1 | 1): WorkoutItem[] | null {
  const groups = supersets(items)
  const g = groups.findIndex((group) => group.some((i) => i.exerciseId === id))
  if (g < 0) return null
  const trade = <T,>(list: T[], from: number) => list.map((x, i) => (i === from ? list[from + by]! : i === from + by ? list[from]! : x))
  const at = groups[g]!.findIndex((i) => i.exerciseId === id)
  if (groups[g]![at + by]) return joinSupersets(groups.map((group, i) => (i === g ? trade(group, at) : group)))
  return groups[g + by] ? joinSupersets(trade(groups, g)) : null
}
