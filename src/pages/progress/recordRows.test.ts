import { expect, it } from 'vitest'
import type { Exercise, WorkoutLog } from '../../types'
import { recordRows } from './recordRows'

const ex = (id: string, unit: Exercise['unit'] = 'reps'): Exercise => ({ id, name: id, muscle: 'Core', equipment: '', weighted: true, unit, step: 2.5, poses: 1 })
const catalog = new Map([ex('bench'), ex('pull-up'), ex('plank', 'seconds')].map((e) => [e.id, e]))
const log = (date: string, sets: Record<string, [weight: number, reps: number]>): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items: [],
  entries: Object.fromEntries(Object.entries(sets).map(([id, [weight, reps]]) => [id, { weight, target: reps, sets: [{ reps, done: true }] }])),
})
const today = '2026-12-24'

it('is empty without lifts', () => expect(recordRows([], catalog, today)).toEqual([]))
it('puts the newest first and names the day of each best', () => {
  const rows = recordRows([
    log('2026-12-01', { bench: [80, 5], 'pull-up': [0, 9] }),
    log('2026-12-08', { bench: [80, 6], 'pull-up': [0, 8] }),
    log('2026-12-15', { bench: [75, 12] }),
    log('2026-12-30', { bench: [200, 1] }),
  ], catalog, today)
  expect(rows).toEqual([
    { id: 'bench', name: 'bench', weight: { value: 80, reps: 6, date: '2026-12-08' }, oneRepMax: { value: 105, date: '2026-12-15' }, date: '2026-12-15' },
    { id: 'pull-up', name: 'pull-up', reps: { value: 9, date: '2026-12-01' }, date: '2026-12-01' },
  ])
})
it('guesses no one-rep max for a hold and keeps exercises that left the catalog', () => {
  const [gone, plank] = recordRows([log('2026-12-01', { plank: [10, 5] }), log('2026-12-02', { gone: [10, 5] })], catalog, today)
  expect(plank).not.toHaveProperty('oneRepMax')
  expect(gone!.name).toBe('Unknown exercise')
})
