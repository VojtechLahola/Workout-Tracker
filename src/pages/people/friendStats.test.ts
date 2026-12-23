import { expect, it } from 'vitest'
import type { WorkoutLog } from '../../types'
import { commonExercises, finishedLogs, whenLabel } from './friendStats'

const log = (date: string, weights: Record<string, number>, done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'Workout', items: [],
  entries: Object.fromEntries(Object.entries(weights).map(([id, weight]) => [id, { weight, target: 5, sets: [{ reps: 5, done }] }])),
})

it('puts the exercise both did most first', () => {
  const mine = [log('2026-12-01', { bench: 60, squat: 90 }), log('2026-12-03', { bench: 60 }), log('2026-12-05', { bench: 60, squat: 90 })]
  const theirs = [log('2026-12-01', { bench: 50, squat: 80 }), log('2026-12-02', { squat: 80 })]
  expect(commonExercises(mine, theirs)).toEqual(['squat', 'bench'])
})

it('leaves out unfinished, unshared and body weight exercises', () => {
  const mine = [log('2026-12-01', { plank: 0, bench: 60 }), log('2026-12-02', { squat: 90 }, false)]
  const theirs = [log('2026-12-01', { plank: 0, squat: 80, row: 40 })]
  expect(commonExercises(mine, theirs)).toEqual([])
})

it('lists finished workouts newest first', () => {
  const logs = [log('2026-12-01', { a: 1 }), log('2026-12-02', { a: 1 }, false), log('2026-12-03', { a: 1 })]
  expect(finishedLogs(logs).map((l) => l.date)).toEqual(['2026-12-03', '2026-12-01'])
})

it('names close days', () => {
  expect(whenLabel('2026-12-22', '2026-12-23')).toBe('yesterday')
  expect(whenLabel('2026-12-21', '2026-12-23')).toBe('Mon 21 Dec')
})
