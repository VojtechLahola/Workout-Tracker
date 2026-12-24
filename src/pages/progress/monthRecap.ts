import { addDays } from '../../lib/dates'
import { minutesOf } from '../../lib/logEdit'
import { countWorkouts, isLifted } from '../../lib/progression'
import { bestsOf, newRecords } from '../../lib/records'
import type { DateKey, Exercise, WorkoutLog } from '../../types'
import { kgLifted } from './setLists'

/** "2026-12" */
export type MonthKey = string

export interface Recap {
  workouts: number
  sets: number
  /** Weight times reps, in kg. */
  lifted: number
  /** Time of the workouts it is known for. */
  minutes: number
  /** How many workouts the time is known for. */
  timed: number
  /** Exercises that beat an earlier best, counted once for each workout. */
  records: number
}

type Catalog = ReadonlyMap<string, Exercise>

export const monthOf = (date: DateKey): MonthKey => date.slice(0, 7)
export const firstDay = (month: MonthKey): DateKey => `${month}-01`
export const previousMonth = (month: MonthKey) => monthOf(addDays(firstDay(month), -1))
const nextMonth = (month: MonthKey) => monthOf(addDays(firstDay(month), 31))
const lastDay = (month: MonthKey) => addDays(firstDay(nextMonth(month)), -1)

/** Every month from the first workout to now, oldest first. Empty without workouts. */
export function monthsOf(logs: readonly WorkoutLog[], today: DateKey): MonthKey[] {
  const first = logs.filter((l) => l.date <= today && Object.values(l.entries).some(isLifted)).map((l) => monthOf(l.date)).sort()[0]
  if (!first) return []
  const months = [monthOf(today)]
  while (months[0]! > first) months.unshift(previousMonth(months[0]!))
  return months
}

/** The days that are counted in a month and in the month before it. This month is compared with the same days of the last one. */
export function periods(month: MonthKey, today: DateKey) {
  const before = previousMonth(month)
  const all = { from: firstDay(before), to: lastDay(before) }
  if (month !== monthOf(today)) return { now: { from: firstDay(month), to: lastDay(month) }, before: all }
  const sameDay = `${before}-${today.slice(8)}`
  return { now: { from: firstDay(month), to: today }, before: { from: all.from, to: sameDay < all.to ? sameDay : all.to } }
}

export function recapOf(logs: readonly WorkoutLog[], catalog: Catalog, { from, to }: { from: DateKey; to: DateKey }): Recap {
  const recap: Recap = { workouts: 0, sets: 0, lifted: 0, minutes: 0, timed: 0, records: 0 }
  for (const log of logs) {
    if (log.date < from || log.date > to || !countWorkouts([log])) continue
    const bests = bestsOf(logs, log.date)
    recap.workouts++
    for (const [id, entry] of Object.entries(log.entries)) {
      const unit = catalog.get(id)?.unit
      recap.sets += entry.sets.filter((s) => s.done).length
      recap.lifted += kgLifted(entry, unit)
      // A guess for one rep makes no sense for something that is held.
      if (newRecords(bests.get(id), entry).some((kind) => kind !== 'oneRepMax' || unit !== 'seconds')) recap.records++
    }
    const minutes = minutesOf(log)
    if (minutes) {
      recap.minutes += minutes
      recap.timed++
    }
  }
  return recap
}

/** "45 min" or "3 h 20 min" */
export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return [hours && `${hours} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(' ')
}
