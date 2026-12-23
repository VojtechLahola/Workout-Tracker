import { daysBetween, mondayOf, relativeDate, shortDate } from '../../lib/dates'
import { plural } from '../../lib/format'
import { bestLifts, countWorkouts, liftHistory } from '../../lib/progression'
import { streakOf } from '../../lib/streak'
import type { DateKey, WorkoutLog } from '../../types'

/** Workouts with at least one finished exercise, newest first. */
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

/** Exercises both people finished, the ones both did most first. Leaves out those nobody used a weight for. */
export function commonExercises(mine: readonly WorkoutLog[], theirs: readonly WorkoutLog[]): string[] {
  const ids = [...new Set(mine.flatMap((log) => Object.keys(log.entries)))]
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
