import type { BodyPart, DateKey, Measurement } from '../../types'
import { dayMonth, daysBetween, isDateKey, shortDate } from '../../lib/dates'
import { kg } from '../../lib/format'

export type MeasureKey = 'weight' | BodyPart
export interface Measure {
  key: MeasureKey
  name: string
  unit: 'kg' | 'cm'
  min: number
  max: number
}

const size = (key: BodyPart, name: string): Measure => ({ key, name, unit: 'cm', min: 10, max: 300 })
export const WEIGHT: Measure = { key: 'weight', name: 'Body weight', unit: 'kg', min: 20, max: 400 }
export const SIZES = [size('waist', 'Waist'), size('chest', 'Chest'), size('hips', 'Hips'), size('arm', 'Upper arm'), size('thigh', 'Thigh')]
export const MEASURES = [WEIGHT, ...SIZES]

/** Catches a year that is only half typed. */
const FIRST_DAY = '2000-01-01'
export const isMeasuringDay = (date: string, today: DateKey): date is DateKey => isDateKey(date) && date >= FIRST_DAY && date <= today

/** What is typed in the form. Only fields that were touched are in it. */
export type Typed = Partial<Record<MeasureKey, string>>
/** New values. Undefined removes a value. */
export type Changes = Partial<Record<MeasureKey, number | undefined>>

/** Reads "80,5" and "80.5". An empty field removes the value. */
export function readTyped(typed: Typed): { changes: Changes; errors: Typed } {
  const changes: Changes = {}
  const errors: Typed = {}
  for (const { key, name, unit, min, max } of MEASURES) {
    if (typed[key] === undefined) continue
    const text = typed[key].trim().replace(',', '.')
    const value = Number(text)
    if (!text) changes[key] = undefined
    else if (!/^\d+(\.\d{0,2})?$/.test(text)) errors[key] = `Type a number in ${unit}, such as ${unit === 'kg' ? '80.5' : '84.5'}.`
    else if (value < min || value > max) errors[key] = `${name} must be between ${min} and ${max} ${unit}.`
    else changes[key] = value
  }
  return { changes, errors }
}

/** The day with the new values. Values that did not change stay. Null when no value is left. */
export function merge(date: DateKey, saved: Measurement | undefined, changes: Changes): Measurement | null {
  const result: Measurement = { date }
  for (const { key } of MEASURES) {
    const value = key in changes ? changes[key] : saved?.[key]
    if (value !== undefined) result[key] = value
  }
  return Object.keys(result).length > 1 ? result : null
}

export interface MeasurePoint {
  date: DateKey
  value: number
}
/** Every value of one measure, oldest first. */
export const pointsOf = (list: readonly Measurement[], key: MeasureKey): MeasurePoint[] =>
  list.flatMap((m) => (m[key] === undefined ? [] : [{ date: m.date, value: m[key] }]))

/** The value to compare with for "the last 30 days": the one closest to 30 days ago. Undefined when there is none near it, or nothing recent. */
export function monthAgo(points: readonly MeasurePoint[], today: DateKey): MeasurePoint | undefined {
  const last = points.at(-1)
  if (!last || daysBetween(last.date, today) > 10) return undefined
  const off = (p: MeasurePoint) => Math.abs(daysBetween(p.date, today) - 30)
  return points.filter((p) => off(p) <= 10).sort((a, b) => off(a) - off(b))[0]
}

/** "+1.5 kg", "−1.5 kg" or "No change" */
export function changeText(from: number, to: number, unit: string) {
  const change = Math.round((to - from) * 100) / 100
  return change ? `${change > 0 ? '+' : '−'}${kg(Math.abs(change))} ${unit}` : 'No change'
}

const RANGES = [{ name: '1 month', days: 31 }, { name: '3 months', days: 91 }, { name: '1 year', days: 365 }]
export const ALL = { name: 'All', days: Infinity }

export const lastDays = (points: readonly MeasurePoint[], days: number, today: DateKey) => points.filter((p) => daysBetween(p.date, today) <= days)

/** Time ranges that hide something and still leave a line, and "All". Empty when there is nothing to choose. */
export function rangesFor(points: readonly MeasurePoint[], today: DateKey) {
  const ranges = RANGES.filter((r) => {
    const count = lastDays(points, r.days, today).length
    return count > 1 && count < points.length
  })
  return ranges.length ? [...ranges, ALL] : []
}

/** For each day the average of that day and the 6 days before it. */
export function weekAverage(points: readonly MeasurePoint[]): MeasurePoint[] {
  return points.map(({ date }, i) => {
    let from = i
    while (from > 0 && daysBetween(points[from - 1]!.date, date) < 7) from--
    const week = points.slice(from, i + 1)
    return { date, value: Math.round((week.reduce((sum, p) => sum + p.value, 0) / week.length) * 10) / 10 }
  })
}
/** An average only says more than the values themselves with at least 10 of them, about 3 a week. */
export const isFrequent = (points: readonly MeasurePoint[]) =>
  points.length >= 10 && points.length / (daysBetween(points[0]!.date, points.at(-1)!.date) / 7) >= 3

/** "3 Mar", with the year when it is not this year. */
export const dayText = (date: DateKey, today: DateKey, weekday = false) =>
  (weekday ? shortDate(date) : dayMonth(date)) + (date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${date.slice(0, 4)}`)
