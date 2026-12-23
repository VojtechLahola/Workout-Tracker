import { expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { buildPlan } from '../../lib/progression'
import type { WorkoutLog } from '../../types'
import { biggestGains, calendar, trainingDays, weeksInARow } from './overview'

const today = '2026-12-23' // a Wednesday
const log = (date: string, weights: Record<string, number>, done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'Push day', items: Object.keys(weights).map((exerciseId) => ({ exerciseId, sets: 1, reps: 8 })),
  entries: Object.fromEntries(Object.entries(weights).map(([id, weight]) => [id, { weight, target: 8, sets: [{ reps: 8, done }] }])),
})
const days = (...dates: string[]) => trainingDays(dates.map((d) => log(d, { bench: 50 })), today)
const gains = (logs: WorkoutLog[]) =>
  biggestGains(buildPlan({ workouts: [], logs, catalog: new Map(), today, settings: { week: Array(7).fill(null), startWeights: {} } }), logs)

it('counts only days with a finished exercise, up to today', () => {
  expect([...trainingDays([log('2026-12-21', { bench: 50 }), log('2026-12-22', { bench: 50 }, false), log('2026-12-24', { bench: 50 })], today).keys()]).toEqual(['2026-12-21'])
})
it('draws twelve weeks that start on a Monday and end today', () => {
  const weeks = calendar(days('2026-12-21'), today)
  expect(weeks).toHaveLength(12)
  expect(weeks[0]!.days[0]!.date).toBe('2026-10-05')
  expect(weeks.at(-1)!.days).toEqual([{ date: '2026-12-21', name: 'Push day' }, { date: '2026-12-22', name: undefined }, { date: today, name: undefined }])
  expect(weeks.map((w) => w.month).filter(Boolean)).toEqual(['Oct', 'Nov', 'Dec'])
})
it('never puts two month names close together', () => {
  for (let i = 0; i < 400; i++) {
    const at = calendar(new Map(), addDays(today, i)).flatMap((w, column) => (w.month ? [column] : []))
    at.slice(1).forEach((column, k) => expect(column - at[k]!).toBeGreaterThan(2))
  }
})
it('counts weeks in a row, and waits for this week', () => {
  expect(weeksInARow(days(), today)).toBe(0)
  expect(weeksInARow(days(today), today)).toBe(1)
  expect(weeksInARow(days('2026-12-08', '2026-12-20'), today)).toBe(2)
  expect(weeksInARow(days('2026-12-08'), today)).toBe(0)
  expect(weeksInARow(days('2026-12-01', '2026-12-14', '2026-12-22'), today)).toBe(2)
})
it('lists the largest gains first and leaves out the rest', () => {
  expect(gains([log('2026-12-01', { bench: 50 })])).toEqual([])
  const list = gains([log('2026-12-01', { bench: 50, squat: 80, curl: 10, row: 40 }), log('2026-12-08', { bench: 52.5, squat: 90, curl: 10, row: 35 })])
  expect(list.map((g) => [g.id, g.kg])).toEqual([['squat', 10], ['bench', 2.5]])
})
