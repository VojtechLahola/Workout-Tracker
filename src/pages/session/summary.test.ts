import { expect, test } from 'vitest'
import { buildPlan } from '../../lib/progression'
import type { Exercise, WorkoutLog } from '../../types'
import { sessionSummary } from './summary'

const exercise = (id: string, unit: Exercise['unit'] = 'reps'): [string, Exercise] => [id, { id, name: id, muscle: 'Chest', equipment: 'barbell', weighted: unit === 'reps', unit, step: 2.5, poses: 1 }]
const catalog = new Map([exercise('bench'), exercise('plank', 'seconds')])
const items = [{ exerciseId: 'bench', sets: 3, reps: 8 }, { exerciseId: 'plank', sets: 2, reps: 45 }]
const today = '2026-12-24'
const log = (date: string, weight: number, extra: Partial<WorkoutLog> = {}): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items,
  entries: { bench: { weight, target: 8, sets: [{ reps: 8, done: true }, { reps: 6, done: true, weight: weight + 5 }, { reps: 8, done: false }] } }, ...extra,
})
const app = (logs: WorkoutLog[]) => ({
  logs, catalog, logFor: (date: string) => logs.find((l) => l.date === date),
  plan: buildPlan({ workouts: [{ id: 'w', name: 'W', items, createdAt: 0 }], settings: { week: Array<string>(7).fill('w'), startWeights: {} }, logs, catalog, today }),
})

test('adds up finished sets with their own weight', () => {
  const sum = sessionSummary(app([log(today, 60, { startedAt: 0 + 1, endedAt: 42 * 60_000 })]), today)
  expect(sum).toEqual({ minutes: 42, sets: 5, setsDone: 2, lifted: 8 * 60 + 6 * 65, records: [] })
})
test('holds do not count as lifted', () => {
  const day = log(today, 60)
  day.entries.plank = { weight: 10, target: 45, sets: [{ reps: 45, done: true }] }
  expect(sessionSummary(app([day]), today)).toMatchObject({ sets: 4, setsDone: 3, lifted: 870 })
})
test('finds records against earlier days only', () => {
  const logs = [log('2026-12-10', 60), log('2026-12-17', 65), log(today, 60)]
  expect(sessionSummary(app(logs), '2026-12-17').records).toEqual([{ exerciseId: 'bench', kinds: ['weight', 'oneRepMax'] }])
  expect(sessionSummary(app(logs), today).records).toEqual([])
})
test('a day that is only planned, and one without a workout', () => {
  expect(sessionSummary(app([]), today)).toEqual({ sets: 5, setsDone: 0, lifted: 0, records: [] })
  expect(sessionSummary(app([]), '2026-12-01')).toEqual({ sets: 0, setsDone: 0, lifted: 0, records: [] })
})
