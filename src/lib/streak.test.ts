import { expect, it } from 'vitest'
import type { Workout, WorkoutLog } from '../types'
import { addDays } from './dates'
import { buildPlan } from './progression'
import { MARKS, streakOf, trainingDays, weekProgress } from './streak'

const today = '2026-12-23' // a Wednesday, so this week is 21 to 27 December
const log = (date: string, done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'Push day', items: [{ exerciseId: 'bench', sets: 1, reps: 8 }],
  entries: { bench: { weight: 50, target: 8, sets: [{ reps: 8, done }] } },
})
const streak = (dates: string[], now = today) => streakOf(dates.map((d) => log(d)), now)

it('counts only days with a finished exercise, up to today', () => {
  expect([...trainingDays([log('2026-12-21'), log('2026-12-22', false), log('2026-12-24')], today).keys()]).toEqual(['2026-12-21'])
})
it('is empty without logs', () => {
  expect(streak([])).toEqual({ current: 0, longest: 0, countedOn: undefined, weeks: [{ monday: '2026-12-21', counts: false }] })
})
it('starts with the first workout', () => {
  expect(streak([today])).toEqual({ current: 1, longest: 1, countedOn: today, weeks: [{ monday: '2026-12-21', counts: true }] })
})
it('waits for this week until it is over', () => {
  const dates = ['2026-12-08', '2026-12-20']
  expect(streak(dates)).toMatchObject({ current: 2, countedOn: undefined })
  expect(streak(dates, '2026-12-27').current).toBe(2)
  expect(streak(dates, '2026-12-28')).toMatchObject({ current: 0, longest: 2 })
})
it('counts a week once, from Monday to Sunday', () => {
  expect(streak(['2026-12-14', '2026-12-16', '2026-12-20']).current).toBe(1)
  expect(streak(['2026-12-20', '2026-12-21']).current).toBe(2)
})
it('starts again after a gap and remembers the longest', () => {
  const s = streak(['2026-11-03', '2026-11-10', '2026-11-17', '2026-12-15', '2026-12-22'])
  expect(s).toMatchObject({ current: 2, longest: 3 })
  expect(s.weeks.map((w) => w.counts)).toEqual([true, true, true, false, false, false, true, true])
})
it('goes on over the end of the year', () => {
  expect(streak(['2026-12-22', '2026-12-31', '2027-01-04'], '2027-01-05').current).toBe(3)
  expect(streak(['2025-12-28', '2026-01-01'], '2026-01-02').current).toBe(2)
})
it('leaves out logs in the future and unfinished ones', () => {
  expect(streak(['2026-12-24', '2027-01-04'])).toMatchObject({ current: 0, longest: 0, countedOn: undefined })
  expect(streakOf([log(today, false)], today).current).toBe(0)
})
it('does not need the logs in order, and names the day that made the week count', () => {
  expect(streak(['2026-12-23', '2026-12-15', '2026-12-22'])).toMatchObject({ current: 2, countedOn: '2026-12-22' })
})
it('shows the last weeks of a long streak', () => {
  const s = streak(Array.from({ length: 60 }, (_, i) => addDays(today, -7 * i)))
  expect(s).toMatchObject({ current: 60, longest: 60 })
  expect(s.weeks).toHaveLength(MARKS)
  expect(s.weeks.at(-1)!.monday).toBe('2026-12-21')
})

it('compares done and planned workouts of this week', () => {
  const workout: Workout = { id: 'w', name: 'Push day', items: [{ exerciseId: 'bench', sets: 1, reps: 8 }], createdAt: 1 }
  // Monday, Wednesday, Friday
  const week = ['w', null, 'w', null, 'w', null, null]
  const progress = (logs: WorkoutLog[], now = today) =>
    weekProgress(buildPlan({ workouts: [workout], logs, catalog: new Map(), today: now, settings: { week, startWeights: {} } }), logs, now)
  expect(progress([log('2026-12-21')])).toEqual({ done: 1, planned: 3 })
  expect(progress([log('2026-12-21'), log(today)])).toEqual({ done: 2, planned: 3 })
  // Monday was missed.
  expect(progress([])).toEqual({ done: 0, planned: 2 })
  expect(progress([log('2026-12-19')], '2026-12-27')).toEqual({ done: 0, planned: 0 })
})
