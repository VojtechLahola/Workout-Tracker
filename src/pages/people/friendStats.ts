import { daysBetween, relativeDate, shortDate } from '../../lib/dates'
import { countWorkouts, liftHistory } from '../../lib/progression'
import type { DateKey, WorkoutLog } from '../../types'

/** Workouts with at least one finished exercise, newest first. */
export const finishedLogs = (logs: readonly WorkoutLog[]) =>
  logs.filter((log) => countWorkouts([log]) > 0).sort((a, b) => (a.date < b.date ? 1 : -1))

/** "today", "yesterday" or "Mon 21 Dec" */
export const whenLabel = (date: DateKey, today: DateKey) =>
  Math.abs(daysBetween(today, date)) <= 1 ? relativeDate(date, today) : shortDate(date)

/** Exercises both people finished, the ones both did most first. Leaves out those nobody used a weight for. */
export function commonExercises(mine: readonly WorkoutLog[], theirs: readonly WorkoutLog[]): string[] {
  const ids = [...new Set(mine.flatMap((log) => Object.keys(log.entries)))]
  return ids
    .map((id) => ({ id, me: liftHistory(mine, id), them: liftHistory(theirs, id) }))
    .filter(({ me, them }) => me.length > 0 && them.length > 0 && [...me, ...them].some((lift) => lift.weight > 0))
    .sort((a, b) => Math.min(b.me.length, b.them.length) - Math.min(a.me.length, a.them.length) || b.me.length - a.me.length)
    .map(({ id }) => id)
}
