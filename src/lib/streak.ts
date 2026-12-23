import type { DateKey, WorkoutLog } from '../types'
import { addDays, mondayOf } from './dates'
import { isDone, type Plan } from './progression'

/** How many weeks the streak shows as marks. */
export const MARKS = 10

export interface Streak {
  /** Weeks in a row that count, up to now. A week that is not over yet never breaks it. */
  current: number
  /** The most weeks in a row ever. */
  longest: number
  /** The day that made this week count, or undefined when it does not count yet. */
  countedOn: DateKey | undefined
  /** The last weeks, this week last. Starts with the first week that was ever trained in. */
  weeks: { monday: DateKey; counts: boolean }[]
}

/** Days with a finished exercise, with the name of the workout. Logs after today do not count. */
export const trainingDays = (logs: readonly WorkoutLog[], today: DateKey): ReadonlyMap<DateKey, string> =>
  new Map(logs.filter((l) => l.date <= today && Object.values(l.entries).some(isDone)).map((l) => [l.date, l.name]))

/** A week from Monday to Sunday counts when at least one exercise was finished in it. */
export function streakOf(logs: readonly WorkoutLog[], today: DateKey): Streak {
  const days = [...trainingDays(logs, today).keys()].sort()
  const counted = new Set(days.map(mondayOf))
  const thisMonday = mondayOf(today)

  // `row` is the number of weeks in a row up to the week the loop is at.
  let row = 0
  let longest = 0
  const weeks: Streak['weeks'] = []
  for (let monday = mondayOf(days[0] ?? today); monday <= thisMonday; monday = addDays(monday, 7)) {
    const counts = counted.has(monday)
    if (counts) row++
    else if (monday < thisMonday) row = 0
    longest = Math.max(longest, row)
    weeks.push({ monday, counts })
  }
  return { current: row, longest, countedOn: days.find((d) => d >= thisMonday), weeks: weeks.slice(-MARKS) }
}

/** "11 weeks in a row" */
export const streakLabel = (weeks: number) => (weeks === 1 ? '1 week so far' : `${weeks} weeks in a row`)

/** Workouts of this week: `done`, and `planned` with the ones that still come. A planned day that was missed is not counted. */
export function weekProgress(plan: Plan, logs: readonly WorkoutLog[], today: DateKey) {
  const trained = trainingDays(logs, today)
  const monday = mondayOf(today)
  const done = [...trained.keys()].filter((d) => d >= monday).length
  const toCome = [...plan.days.keys()].filter((d) => d >= today && d < addDays(monday, 7) && !trained.has(d)).length
  return { done, planned: done + toCome }
}
