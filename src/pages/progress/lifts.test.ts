import { expect, it } from 'vitest'
import { buildPlan } from '../../lib/progression'
import type { Exercise, Workout, WorkoutLog } from '../../types'
import { byNextDay, comingLifts, gainOf, lastDays, neighbors, otherExercises, rangesFor } from './lifts'

const ex = (id: string): Exercise => ({ id, name: id, muscle: 'Chest', equipment: 'barbell', weighted: true, unit: 'reps', step: 2.5, poses: 2 })
const catalog = new Map(['bench', 'row', 'curl'].map((id) => [id, ex(id)]))
const workout = (id: string, ...ids: string[]): Workout => ({ id, name: id, createdAt: 0, items: ids.map((exerciseId) => ({ exerciseId, sets: 1, reps: 8 })) })
const log = (date: string, workoutId: string, ...ids: string[]): WorkoutLog => ({
  date, workoutId, name: workoutId, items: workout('', ...ids).items,
  entries: Object.fromEntries(ids.map((id) => [id, { weight: 50, target: 8, sets: [{ reps: 8, done: true }] }])),
})
const today = '2026-12-23' // a Wednesday
const workouts = [workout('unplanned', 'row'), workout('friday', 'bench'), workout('wednesday', 'bench', 'row')]
const plan = (logs: WorkoutLog[]) =>
  buildPlan({ workouts, logs, catalog, today, settings: { week: [null, null, 'wednesday', null, 'friday', null, null], startWeights: {} } })

it('finds the next day of an exercise, in any workout or in one', () => {
  expect(comingLifts(plan([]), 'bench')[0]!.day.date).toBe(today)
  expect(comingLifts(plan([]), 'bench', 'friday')[0]!.day.date).toBe('2026-12-25')
  expect(comingLifts(plan([]), 'row', 'unplanned')).toEqual([])
})
it('skips today once the exercise is done, also when the workout is not', () => {
  const started = log(today, 'wednesday', 'bench', 'row')
  delete started.entries.row
  expect(comingLifts(plan([started]), 'bench', 'wednesday')[0]!.day.date).toBe('2026-12-30')
  expect(comingLifts(plan([started]), 'row', 'wednesday')[0]!.day.date).toBe(today)
})
it('puts the workout that comes next first', () => {
  expect(byNextDay(plan([]), workouts).map((w) => w.workout.id)).toEqual(['wednesday', 'friday', 'unplanned'])
})
it('lists finished exercises that are in no workout, newest first', () => {
  expect(otherExercises([workout('w', 'bench')], [log('2026-12-01', 'w', 'bench', 'curl'), log('2026-12-08', 'w', 'row')])).toEqual(['row', 'curl'])
})
it('measures a gain from the second lift on', () => {
  const lifts = [{ date: '2026-12-01', weight: 50 }, { date: '2026-12-08', weight: 57.5 }]
  expect(gainOf([])).toBeUndefined()
  expect(gainOf(lifts.slice(0, 1))).toBeUndefined()
  expect(gainOf(lifts)).toEqual({ from: 50, to: 57.5, kg: 7.5, since: '2026-12-01' })
})
it('knows the exercises next to one in a workout', () => {
  const w = workout('w', 'bench', 'row', 'curl')
  expect(neighbors(w, 'bench')).toEqual({ index: 0, count: 3, previous: undefined, next: 'row' })
  expect(neighbors(w, 'curl')).toEqual({ index: 2, count: 3, previous: 'row', next: undefined })
  expect(neighbors(w, 'squat').next).toBeUndefined()
})
it('offers a time range only when it hides something', () => {
  const from = (date: string) => rangesFor([{ date, weight: 50 }], today).map((r) => r.name)
  expect(rangesFor([], today)).toEqual([])
  expect(from('2026-12-01')).toEqual([])
  expect(from('2026-06-01')).toEqual(['3 months', 'All'])
  expect(from('2025-06-01')).toEqual(['3 months', '1 year', 'All'])
})
it('keeps the latest lift in every range', () => {
  const old = [{ date: '2025-01-01', weight: 50 }, { date: '2025-02-01', weight: 55 }]
  expect(lastDays(old, 91, today)).toEqual([old[1]])
  expect(lastDays(old, Infinity, today)).toEqual(old)
})
