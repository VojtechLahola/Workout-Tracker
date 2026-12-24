import { supersets } from '../../lib/logEdit'
import { isDone } from '../../lib/progression'
import type { WorkoutItem, WorkoutLog } from '../../types'

const setsDone = (log: WorkoutLog | undefined, id: string) => log?.entries[id]?.sets.filter((s) => s.done).length ?? 0
const setsOf = (log: WorkoutLog | undefined, item: WorkoutItem) => log?.entries[item.exerciseId]?.sets.length ?? item.sets

/** Whose turn it is in a superset: the unfinished exercise with the fewest sets done. */
export function turnOf<T extends WorkoutItem>(group: readonly T[], log: WorkoutLog | undefined): T | undefined {
  const open = group.filter((e) => !isDone(log?.entries[e.exerciseId]))
  return open.sort((a, b) => setsDone(log, a.exerciseId) - setsDone(log, b.exerciseId))[0]
}

/** The exercise to do now: it stays with the one just used, then goes to one that was started, then to the first unfinished one. */
export function currentOf<T extends WorkoutItem>(items: readonly T[], log: WorkoutLog | undefined, used?: string): T | undefined {
  const open = supersets(items).filter((g) => turnOf(g, log))
  const group = open.find((g) => g.some((e) => e.exerciseId === used))
    ?? open.find((g) => g.some((e) => setsDone(log, e.exerciseId) > 0))
    ?? open[0]
  return group && turnOf(group, log)
}

/** True when it is time to rest after a set of this exercise: every exercise of its superset did as many sets, or has none left. */
export function roundDone(items: readonly WorkoutItem[], log: WorkoutLog, id: string): boolean {
  const group = supersets(items).find((g) => g.some((e) => e.exerciseId === id)) ?? []
  const round = setsDone(log, id)
  return group.every((e) => setsDone(log, e.exerciseId) >= Math.min(round, setsOf(log, e)))
}
