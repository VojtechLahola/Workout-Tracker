import { expect, it } from 'vitest'
import type { Exercise, WorkoutLog } from '../../types'
import { duration, monthsOf, periods, recapOf } from './monthRecap'

const today = '2026-12-24'
const plank: Exercise = { id: 'plank', name: 'Plank', muscle: 'Core', equipment: '', weighted: false, unit: 'seconds', step: 2.5, poses: 1 }
const catalog = new Map([['plank', plank]])
const log = (date: string, id: string, weight: number, reps: number, minutes?: number): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items: [], entries: { [id]: { weight, target: reps, sets: [{ reps, done: true }, { reps, done: true }] } },
  ...(minutes && { startedAt: 1_000_000, endedAt: 1_000_000 + minutes * 60_000 }),
})

it('compares this month with the same days of last month', () => {
  expect(periods('2026-12', today)).toEqual({ now: { from: '2026-12-01', to: today }, before: { from: '2026-11-01', to: '2026-11-24' } })
  // February has no 30th.
  expect(periods('2026-03', '2026-03-30').before).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  expect(periods('2027-01', '2027-01-05').before).toEqual({ from: '2026-12-01', to: '2026-12-05' })
})
it('compares a month that is over with the whole month before', () => {
  expect(periods('2026-11', today)).toEqual({ now: { from: '2026-11-01', to: '2026-11-30' }, before: { from: '2026-10-01', to: '2026-10-31' } })
})
it('lists the months from the first workout on', () => {
  expect(monthsOf([], today)).toEqual([])
  expect(monthsOf([log('2026-10-31', 'bench', 50, 8)], today)).toEqual(['2026-10', '2026-11', '2026-12'])
})
it('adds up a month, with records only over earlier lifts', () => {
  const logs = [log('2026-11-30', 'bench', 50, 8, 40), log('2026-12-01', 'bench', 50, 8), log('2026-12-08', 'bench', 60, 8, 50), log('2026-12-09', 'row', 40, 10)]
  expect(recapOf(logs, catalog, { from: '2026-12-01', to: today })).toEqual({ workouts: 3, sets: 6, lifted: 2 * (400 + 480 + 400), minutes: 50, timed: 1, records: 1 })
  expect(recapOf([], catalog, { from: '2026-12-01', to: today })).toEqual({ workouts: 0, sets: 0, lifted: 0, minutes: 0, timed: 0, records: 0 })
})
it('counts holds as sets, but not as kg or a one-rep max', () => {
  const recap = recapOf([log('2026-12-01', 'plank', 10, 5), log('2026-12-02', 'plank', 10, 8), log('2026-12-03', 'plank', 5, 12)], catalog, { from: '2026-12-01', to: today })
  expect(recap).toMatchObject({ workouts: 3, sets: 6, lifted: 0, records: 0 })
})
it('writes a duration', () => {
  expect([0, 45, 60, 200].map(duration)).toEqual(['0 min', '45 min', '1 h', '3 h 20 min'])
})
