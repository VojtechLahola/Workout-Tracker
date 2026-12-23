import { addDays, dayMonth, mondayOf } from '../../lib/dates'
import type { Plan } from '../../lib/progression'
import type { DateKey, WorkoutLog } from '../../types'
import { gainOf } from './lifts'

/** Weeks in the training calendar, with this week as the last one. */
export const WEEKS = 12

export interface CalendarWeek {
  /** "Dec", above the first week that starts in a month. */
  month: string
  /** Monday first. Days after today are left out. */
  days: { date: DateKey; name: string | undefined }[]
}

export function calendar(trained: ReadonlyMap<DateKey, string>, today: DateKey): CalendarWeek[] {
  const mondays = Array.from({ length: WEEKS }, (_, i) => addDays(mondayOf(today), (i - WEEKS + 1) * 7))
  const months = mondays.map((m) => dayMonth(m).split(' ')[1]!)
  const labels = months.map((month, i) => (month === months[i - 1] ? '' : month))
  // The first month is cut off, so its name gives way when the next one is too close.
  if (labels[1] || labels[2]) labels[0] = ''
  return mondays.map((monday, i) => ({
    month: labels[i]!,
    days: Array.from({ length: 7 }, (_, d) => addDays(monday, d)).filter((date) => date <= today).map((date) => ({ date, name: trained.get(date) })),
  }))
}

/** The exercises whose weight went up the most since the first time, largest gain first. */
export function biggestGains(plan: Plan, logs: readonly WorkoutLog[], most = 5) {
  const ids = [...new Set(logs.flatMap((l) => Object.keys(l.entries)))]
  return ids
    .flatMap((id) => {
      const gain = gainOf(plan.history(id))
      return gain && gain.kg > 0 ? [{ id, ...gain }] : []
    })
    .sort((a, b) => b.kg - a.kg)
    .slice(0, most)
}
