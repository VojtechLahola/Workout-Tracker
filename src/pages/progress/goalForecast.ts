import { addDays, weekdayIndex } from '../../lib/dates'
import { WINS_TO_INCREASE } from '../../lib/progression'
import type { DateKey, Week, Workout } from '../../types'
import type { ComingLift } from './lifts'

/** Further ahead than this, a date says nothing. */
const MOST_DAYS = 5 * 365

export type Forecast =
  | { kind: 'date'; date: DateKey }
  /** More than five years away. */
  | { kind: 'far' }
  | { kind: 'unplanned' }
  /** The plan does not raise this weight. */
  | { kind: 'still' }

/** Weekdays (0 is Monday) with a workout that has this exercise. */
export function weekdaysOf(week: Week, workouts: readonly Workout[], exerciseId: string): number[] {
  const ids = new Set(workouts.filter((w) => w.items.some((i) => i.exerciseId === exerciseId)).map((w) => w.id))
  return week.flatMap((id, day) => (id && ids.has(id) ? [day] : []))
}

/** When the plan first asks for the goal weight, if every workout goes well. Follows the planned lifts, and then counts on by the same rule. */
export function forecastGoal({ goal, coming, weekdays, step }: { goal: number; coming: readonly ComingLift[]; weekdays: readonly number[]; step: number }): Forecast {
  const last = coming.at(-1)
  if (!last) return { kind: 'unplanned' }
  const planned = coming.find((l) => l.item.weight >= goal)
  if (planned) return { kind: 'date', date: planned.day.date }
  if (!weekdays.length) return { kind: 'unplanned' }
  if (step <= 0 || last.item.weight <= 0) return { kind: 'still' }

  let { weight, wins } = last.item
  wins++
  for (let i = 1; i <= MOST_DAYS; i++) {
    const date = addDays(last.day.date, i)
    if (!weekdays.includes(weekdayIndex(date))) continue
    if (wins >= WINS_TO_INCREASE) {
      weight = Math.round((weight + step) * 100) / 100
      wins = 0
    }
    if (weight >= goal) return { kind: 'date', date }
    wins++
  }
  return { kind: 'far' }
}

/** How far from the first weight to the goal, from 0 to 1. */
export const goalShare = (first: number, now: number, goal: number) => (now >= goal ? 1 : Math.max(0, (now - first) / (goal - first)))

/** "82,5" gives 82.5. Undefined when it is not a weight. */
export function parseWeight(text: string): number | undefined {
  const value = Number(text.trim().replace(',', '.'))
  return /^\d{1,3}([.,]\d{1,2})?$/.test(text.trim()) && value > 0 ? value : undefined
}
