import type { DateKey } from '../types'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

const pad = (n: number) => String(n).padStart(2, '0')
const DAY = 86_400_000

/** Keys are handled as UTC midnights, so daylight saving never moves a day. */
export const toTime = (key: DateKey) => Date.parse(`${key}T00:00:00Z`)
const toKey = (time: number): DateKey => new Date(time).toISOString().slice(0, 10)

export function todayKey(now = new Date()): DateKey {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
export const isDateKey = (s: string | undefined): s is DateKey =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toTime(s)) && toKey(toTime(s)) === s
export const addDays = (key: DateKey, days: number): DateKey => toKey(toTime(key) + days * DAY)
export const daysBetween = (from: DateKey, to: DateKey) => Math.round((toTime(to) - toTime(from)) / DAY)
/** 0 is Monday, 6 is Sunday. */
export const weekdayIndex = (key: DateKey) => (new Date(toTime(key)).getUTCDay() + 6) % 7
export const mondayOf = (key: DateKey): DateKey => addDays(key, -weekdayIndex(key))

const format = (key: DateKey, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(toTime(key))

/** "23 Dec" */
export const dayMonth = (key: DateKey) => format(key, { day: 'numeric', month: 'short' })
/** "Wed" */
export const shortWeekday = (key: DateKey) => WEEKDAYS[weekdayIndex(key)]!.slice(0, 3)
/** "Wed 23 Dec" */
export const shortDate = (key: DateKey) => `${shortWeekday(key)} ${dayMonth(key)}`
/** "Wednesday 23 Dec" */
export const longDate = (key: DateKey) => `${WEEKDAYS[weekdayIndex(key)]} ${dayMonth(key)}`
/** "October" or, with a year, "October 2026" */
export const monthName = (key: DateKey, year = false) => format(key, { month: 'long', ...(year ? { year: 'numeric' } : {}) })
/** "today", "tomorrow", "yesterday" or "Wednesday 23 Dec" */
export function relativeDate(key: DateKey, today: DateKey) {
  const d = daysBetween(today, key)
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : longDate(key)
}
