import type { LoggedExercise, LoggedSet, WorkoutItem, WorkoutLog } from '../types'
import { emptyEntry, setWeight, type PlannedExercise } from './progression'

/** The most exercises firestore.rules allows in one log. */
export const MAX_ITEMS = 40
const MAX_SETS = 20

const round = (weight: number) => Math.min(999, Math.max(0, Math.round(weight * 100) / 100))

/** Makes the weight most sets have (the heavier one in a tie) the weight of the exercise, and only keeps the others with their set. */
export function tidy(entry: LoggedExercise): LoggedExercise {
  const count = new Map<number, number>()
  for (const s of entry.sets) count.set(setWeight(entry, s), (count.get(setWeight(entry, s)) ?? 0) + 1)
  const weight = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? entry.weight
  return {
    ...entry, weight,
    sets: entry.sets.map((s): LoggedSet => ({ reps: s.reps, done: s.done, ...(setWeight(entry, s) !== weight && { weight: setWeight(entry, s) }) })),
  }
}

/** Changes one set. A new weight also goes to the sets after it that are not done yet and had the same weight. */
export function changeSet(entry: LoggedExercise, index: number, patch: Partial<LoggedSet>): LoggedExercise {
  const before = entry.sets[index] && setWeight(entry, entry.sets[index])
  return tidy({
    ...entry,
    sets: entry.sets.map((s, i) => {
      if (i === index) return { ...s, ...patch, weight: round(patch.weight ?? setWeight(entry, s)), reps: Math.min(999, Math.max(0, patch.reps ?? s.reps)) }
      const follows = patch.weight !== undefined && i > index && !s.done && setWeight(entry, s) === before
      return { ...s, weight: follows ? round(patch.weight!) : setWeight(entry, s) }
    }),
  })
}

/** One more set, the same as the last one. */
export function addSet(entry: LoggedExercise): LoggedExercise {
  const last = entry.sets.at(-1)
  return entry.sets.length >= MAX_SETS ? entry : { ...entry, sets: [...entry.sets, { ...last, reps: last?.reps ?? entry.target, done: false }] }
}
/** An exercise keeps at least one set. */
export const removeSet = (entry: LoggedExercise, index: number): LoggedExercise =>
  entry.sets.length > 1 ? tidy({ ...entry, sets: entry.sets.filter((_, i) => i !== index) }) : entry

/** Changes the entry of a planned exercise. It is made first when nothing was logged yet. */
export const editEntry = (log: WorkoutLog, planned: PlannedExercise, change: (entry: LoggedExercise) => LoggedExercise): WorkoutLog => ({
  ...log, entries: { ...log.entries, [planned.exerciseId]: change(log.entries[planned.exerciseId] ?? emptyEntry(planned)) },
})

const without = (log: WorkoutLog, id: string) => {
  const { [id]: _gone, ...entries } = log.entries
  return entries
}

// The three below change one day only. The saved workout stays as it is.
export const addItem = (log: WorkoutLog, item: WorkoutItem): WorkoutLog =>
  log.items.length >= MAX_ITEMS || log.items.some((i) => i.exerciseId === item.exerciseId) ? log : { ...log, items: [...log.items, item] }

export const removeItem = (log: WorkoutLog, id: string): WorkoutLog => ({ ...log, items: keepItems(log.items, (i) => i.exerciseId !== id), entries: without(log, id) })

/** Puts another exercise in the same place. */
export const swapItem = (log: WorkoutLog, id: string, item: WorkoutItem): WorkoutLog =>
  log.items.some((i) => i.exerciseId === item.exerciseId) ? log
    : { ...log, items: log.items.map((i) => (i.exerciseId === id ? { ...item, ...(i.withNext && { withNext: true as const }) } : i)), entries: without(log, id) }

const setsDone = (log: WorkoutLog) => Object.values(log.entries).reduce((sum, e) => sum + e.sets.filter((s) => s.done).length, 0)
/** Remembers when the first and the last set were ticked off. */
export const withTimes = (before: WorkoutLog, after: WorkoutLog, now: number): WorkoutLog =>
  setsDone(after) > setsDone(before) ? { ...after, startedAt: before.startedAt ?? now, endedAt: now } : after

/** How long the workout took in minutes. Undefined when it is not known, or too long to be true. */
export function minutesOf(log: WorkoutLog | undefined): number | undefined {
  if (!log?.startedAt || !log.endedAt) return undefined
  const minutes = Math.round((log.endedAt - log.startedAt) / 60_000)
  return minutes >= 1 && minutes <= 300 ? minutes : undefined
}

/** Runs of exercises done together. An exercise without a superset is a group of one. */
export function supersets<T extends WorkoutItem>(items: readonly T[]): T[][] {
  const groups: T[][] = []
  items.forEach((item, i) => {
    if (i > 0 && items[i - 1]!.withNext) groups.at(-1)!.push(item)
    else groups.push([item])
  })
  return groups
}

/** Turns groups back into one list. The last exercise of a group has no superset mark, so it never points at the wrong one. */
export const joinSupersets = (groups: readonly WorkoutItem[][]): WorkoutItem[] =>
  groups.flatMap((group) => group.map(({ withNext: _, ...item }, i): WorkoutItem => (i < group.length - 1 ? { ...item, withNext: true } : item)))

/** Only the exercises that fit. The rest of a superset stays together. */
export const keepItems = (items: readonly WorkoutItem[], fits: (item: WorkoutItem) => boolean) => joinSupersets(supersets(items).map((group) => group.filter(fits)))
