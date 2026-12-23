import { expect, test } from 'vitest'
import type { WorkoutLog } from '../../types'
import type { PlannedExercise } from '../../lib/progression'
import { lastTime, nextUnfinished } from './history'

const log = (date: string, entries: Record<string, boolean[]>): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items: [],
  entries: Object.fromEntries(Object.entries(entries).map(([id, sets]) => [id, { weight: 50, target: 8, sets: sets.map((done) => ({ reps: 8, done })) }])),
})
const planned = (exerciseId: string): PlannedExercise => ({ exerciseId, sets: 1, reps: 8, weight: 50, increase: 0, wins: 0, done: false })

test('finds the newest day before this one, whatever the order of the logs', () => {
  const logs = [log('2026-12-09', { a: [true] }), log('2026-12-16', { a: [true, false] }), log('2026-12-02', { a: [true] }), log('2026-12-23', { a: [true] })]
  expect(lastTime(logs, 'a', '2026-12-23')?.date).toBe('2026-12-16')
  expect(lastTime(logs, 'a', '2026-12-09')?.date).toBe('2026-12-02')
})
test('skips days without a finished set', () => {
  expect(lastTime([log('2026-12-02', { a: [true] }), log('2026-12-09', { a: [false] }), log('2026-12-16', {})], 'a', '2026-12-23')?.date).toBe('2026-12-02')
  expect(lastTime([], 'a', '2026-12-23')).toBeUndefined()
})
test('goes on to what follows, then to what was skipped', () => {
  const day = ['a', 'b', 'c'].map(planned)
  expect(nextUnfinished(day, 0, undefined)?.exerciseId).toBe('b')
  expect(nextUnfinished(day, 0, log('2026-12-23', { b: [true] }))?.exerciseId).toBe('c')
  expect(nextUnfinished(day, 2, log('2026-12-23', { b: [true] }))?.exerciseId).toBe('a')
  expect(nextUnfinished(day, 2, log('2026-12-23', { a: [true], b: [true] }))).toBeUndefined()
})
