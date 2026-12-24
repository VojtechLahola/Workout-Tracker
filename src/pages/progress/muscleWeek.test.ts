import { expect, it } from 'vitest'
import { buildPlan } from '../../lib/progression'
import type { Exercise, Muscle, Workout, WorkoutLog } from '../../types'
import { muscleWeek } from './muscleWeek'

const today = '2026-12-23' // a Wednesday
const ex = (id: string, muscle: Muscle): [string, Exercise] => [id, { id, name: id, muscle, equipment: '', weighted: true, unit: 'reps', step: 2.5, poses: 1 }]
const catalog = new Map([ex('bench', 'Chest'), ex('row', 'Back')])
const workout: Workout = { id: 'w', name: 'W', createdAt: 0, items: [{ exerciseId: 'bench', sets: 4, reps: 8 }, { exerciseId: 'row', sets: 3, reps: 8 }] }
const log = (date: string, id: string, done: number, open = 0): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items: workout.items,
  entries: { [id]: { weight: 50, target: 8, sets: Array.from({ length: done + open }, (_, i) => ({ reps: 8, done: i < done })) } },
})
const rows = (logs: WorkoutLog[]) =>
  muscleWeek(logs, buildPlan({ workouts: [workout], logs, catalog, today, settings: { week: ['w', null, 'w', null, null, null, 'w'], startWeights: {} } }), catalog, today)

it('counts what is planned from today to Sunday', () => {
  expect(rows([])).toEqual([{ muscle: 'Chest', done: 0, toCome: 8, lastWeek: 0 }, { muscle: 'Back', done: 0, toCome: 6, lastWeek: 0 }])
})
it('splits a started day into done and to come', () => {
  expect(rows([log(today, 'bench', 1, 3)])[0]).toEqual({ muscle: 'Chest', done: 1, toCome: 7, lastWeek: 0 })
})
it('compares with the whole week before, and not older ones', () => {
  expect(rows([log('2026-12-13', 'bench', 9), log('2026-12-14', 'bench', 4), log('2026-12-20', 'bench', 2), log('2026-12-21', 'bench', 3)])[0])
    .toEqual({ muscle: 'Chest', done: 3, toCome: 8, lastWeek: 6 })
})
it('keeps exercises that left the catalog under Other', () => {
  expect(rows([log('2026-12-21', 'gone', 3)]).at(-1)).toEqual({ muscle: 'Other', done: 3, toCome: 0, lastWeek: 0 })
})
