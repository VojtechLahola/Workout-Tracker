import { dayMonth, daysBetween, monthName, shortDate } from '../../lib/dates'
import { isLifted, type Plan, type PlannedDay, type PlannedExercise, type WeightPoint } from '../../lib/progression'
import type { DateKey, Workout, WorkoutLog } from '../../types'

export interface ComingLift {
  day: PlannedDay
  item: PlannedExercise
}

/** The planned days that still have this exercise to do, soonest first. Optionally in one workout only. */
export function comingLifts(plan: Plan, exerciseId: string, workoutId?: string): ComingLift[] {
  return [...plan.days.values()].flatMap((day) => {
    if (day.past || (workoutId && day.workoutId !== workoutId)) return []
    const item = day.exercises.find((e) => e.exerciseId === exerciseId && !e.done)
    return item ? [{ day, item }] : []
  })
}

/** Workouts in the order they come up. Those without a planned day are last. */
export function byNextDay(plan: Plan, workouts: readonly Workout[]) {
  return workouts
    .map((workout) => ({ workout, next: plan.nextDay(workout.id) }))
    .sort((a, b) => (a.next?.date ?? '9').localeCompare(b.next?.date ?? '9'))
}

/** Exercises that were done before but are in no workout now, last done first. */
export function otherExercises(workouts: readonly Workout[], logs: readonly WorkoutLog[]): string[] {
  const current = new Set(workouts.flatMap((w) => w.items.map((i) => i.exerciseId)))
  const done = [...logs].sort((a, b) => (a.date < b.date ? 1 : -1))
    .flatMap((l) => l.items.map((i) => i.exerciseId).filter((id) => isLifted(l.entries[id])))
  return [...new Set(done)].filter((id) => !current.has(id))
}

/** How much the weight changed between the first and the last lift, or nothing before the second lift. */
export function gainOf(history: readonly WeightPoint[]) {
  const first = history[0]
  const now = history.at(-1)
  if (!first || !now || history.length < 2) return undefined
  return { from: first.weight, to: now.weight, kg: now.weight - first.weight, since: first.date }
}

/** "October" with "in", or a day with "on" when it was this month. The year is added when it is not clear. */
export function sinceText(date: DateKey, today: DateKey): [string, 'in' | 'on'] {
  if (date.slice(0, 7) === today.slice(0, 7)) return [dayMonth(date), 'on']
  return [monthName(date, daysBetween(date, today) > 300), 'in']
}

/** The exercises before and after this one in a workout. */
export function neighbors(workout: Workout, exerciseId: string) {
  const ids = workout.items.map((i) => i.exerciseId)
  const index = ids.indexOf(exerciseId)
  return { index, count: ids.length, previous: ids[index - 1], next: index < 0 ? undefined : ids[index + 1] }
}

export const RANGES = [{ name: '3 months', days: 91 }, { name: '1 year', days: 365 }, { name: 'All', days: Infinity }] as const

/** The time ranges that show less than everything, and "All". Empty when there is nothing to choose. */
export function rangesFor(history: readonly { date: DateKey }[], today: DateKey) {
  const age = history[0] ? daysBetween(history[0].date, today) : 0
  const ranges = RANGES.filter((r) => r.days < age || r.days === Infinity)
  return ranges.length > 1 ? ranges : []
}

/** The lifts of the last days. The latest lift always stays, so the graph is never empty. */
export const lastDays = <T extends { date: DateKey }>(history: readonly T[], days: number, today: DateKey) =>
  history.filter((p, i) => i === history.length - 1 || daysBetween(p.date, today) <= days)

/** "Fri 12 Dec", with the year when it was another one. */
export const dayLabel = (date: DateKey, today: DateKey) => shortDate(date) + (date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${date.slice(0, 4)}`)
