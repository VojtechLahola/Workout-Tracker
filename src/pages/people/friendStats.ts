import { daysBetween, mondayOf, relativeDate, shortDate } from '../../lib/dates'
import { cleanItems } from '../../data/backend'
import { kg, plural, setsLabel } from '../../lib/format'
import { supersets } from '../../lib/logEdit'
import { bestLifts, countWorkouts, liftHistory, setWeight } from '../../lib/progression'
import { streakOf } from '../../lib/streak'
import type { DateKey, Exercise, LoggedExercise, WorkoutLog } from '../../types'
import type { Start } from '../workouts/templates'

/** An exercise someone made for themselves. Friends cannot see what it is. */
export const isOwn = (id: string) => id.startsWith('own-')

/** Workouts with at least one finished set, newest first. */
export const finishedLogs = (logs: readonly WorkoutLog[]) =>
  logs.filter((log) => countWorkouts([log]) > 0).sort((a, b) => (a.date < b.date ? 1 : -1))

/** "today", "yesterday" or "Mon 21 Dec" */
export const whenLabel = (date: DateKey, today: DateKey) =>
  Math.abs(daysBetween(today, date)) <= 1 ? relativeDate(date, today) : shortDate(date)

/** "today", "yesterday", "3 days ago" or "Sun 6 Dec" */
export function agoLabel(date: DateKey, today: DateKey) {
  const days = daysBetween(date, today)
  // A friend in another time zone can already be a day ahead.
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : shortDate(date)
}

/** Finished workouts since Monday. */
export const workoutsThisWeek = (logs: readonly WorkoutLog[], today: DateKey) => finishedLogs(logs).filter((log) => log.date >= mondayOf(today)).length

/** "Streak: 12 weeks, yours: 11", or nothing while the friend has no streak. */
export function streakText(theirs: readonly WorkoutLog[], mine: readonly WorkoutLog[], today: DateKey) {
  const { current } = streakOf(theirs, today)
  return current ? `Streak: ${plural(current, 'week')}, yours: ${streakOf(mine, today).current}` : ''
}

/** Most workouts first. With the same number, the order stays as it was. */
export const byCount = <T extends { count: number }>(people: readonly T[]) => [...people].sort((a, b) => b.count - a.count)

export interface Lift {
  id: string
  weight: number
}
/** Best lifts done with a weight, heaviest first. */
export const heaviestLifts = (logs: readonly WorkoutLog[]): Lift[] =>
  [...bestLifts(logs)].map(([id, weight]) => ({ id, weight })).filter((lift) => lift.weight > 0).sort((a, b) => b.weight - a.weight)

/** Exercises both people finished, the ones both did most first. Leaves out own exercises and those nobody used a weight for. */
export function commonExercises(mine: readonly WorkoutLog[], theirs: readonly WorkoutLog[]): string[] {
  const ids = [...new Set(mine.flatMap((log) => Object.keys(log.entries)))].filter((id) => !isOwn(id))
  return ids
    .map((id) => ({ id, me: liftHistory(mine, id), them: liftHistory(theirs, id) }))
    .filter(({ me, them }) => me.length > 0 && them.length > 0 && [...me, ...them].some((lift) => lift.weight > 0))
    .sort((a, b) => Math.min(b.me.length, b.them.length) - Math.min(a.me.length, a.them.length) || b.me.length - a.me.length)
    .map(({ id }) => id)
}

/** The best lift of both people for every exercise they share. */
export function compareLifts(mine: readonly WorkoutLog[], theirs: readonly WorkoutLog[]) {
  const me = bestLifts(mine)
  const them = bestLifts(theirs)
  return commonExercises(mine, theirs).map((id) => ({ id, me: me.get(id) ?? 0, them: them.get(id) ?? 0 }))
}

/** "3 sets of 6 reps at 70 kg", or "6, 5 reps at 70 kg, 1 set of 8 reps at 60 kg" when sets differ. Empty when no set was done. */
export function setsText(entry: LoggedExercise | undefined, unit?: Exercise['unit']) {
  const runs: { weight: number; reps: number[] }[] = []
  for (const set of entry?.sets.filter((s) => s.done) ?? []) {
    const weight = setWeight(entry!, set)
    const last = runs.at(-1)
    if (last?.weight === weight) last.reps.push(set.reps)
    else runs.push({ weight, reps: [set.reps] })
  }
  return runs.map(({ weight, reps }) => {
    const same = reps.every((r) => r === reps[0])
    // Without the unit, 45 could be reps or seconds.
    const sets = !unit ? (same ? `${plural(reps.length, 'set')} of ${reps[0]}` : `sets of ${reps.join(', ')}`)
      : same ? setsLabel(reps.length, reps[0]!, unit) : `${reps.join(', ')} ${unit}`
    return `${sets} ${weight ? `at ${kg(weight)} kg` : 'with body weight'}`
  }).join(', ')
}

const MAX_NAME = 30
/** Fills in the Build page with the workout of a friend. Exercises we do not know are left out, also from their superset. */
export function startFromLog(log: WorkoutLog, friend: string, catalog: ReadonlyMap<string, Exercise>): Start {
  const items = supersets(cleanItems(log.items)).flatMap((group) => {
    const known = group.filter((i) => !isOwn(i.exerciseId) && catalog.has(i.exerciseId))
    return known.map(({ withNext: _, ...item }, i) => (i < known.length - 1 ? { ...item, withNext: true as const } : item))
  })
  return { from: `${log.name} by ${friend}`, name: log.name.slice(0, MAX_NAME).trim(), items }
}
