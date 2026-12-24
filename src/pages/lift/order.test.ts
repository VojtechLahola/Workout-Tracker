import { expect, test } from 'vitest'
import type { WorkoutItem, WorkoutLog } from '../../types'
import { currentOf, roundDone } from './order'

const items: WorkoutItem[] = [
  { exerciseId: 'a', sets: 2, reps: 8 },
  { exerciseId: 'b', sets: 3, reps: 8, withNext: true },
  { exerciseId: 'c', sets: 2, reps: 8 },
  { exerciseId: 'd', sets: 1, reps: 8 },
]
/** done('a', 1) has one set of a done. */
const log = (done: Record<string, number>): WorkoutLog => ({
  date: '2026-12-24', workoutId: 'w', name: 'W', items,
  entries: Object.fromEntries(items.filter((i) => done[i.exerciseId]).map((i) => [i.exerciseId, { weight: 50, target: 8, sets: Array.from({ length: i.sets }, (_, n) => ({ reps: 8, done: n < done[i.exerciseId]! })) }])),
})
const now = (done: Record<string, number>, used?: string) => currentOf(items, log(done), used)?.exerciseId

test('starts at the top and ends with nothing', () => {
  expect(currentOf(items, undefined)?.exerciseId).toBe('a')
  expect(now({ a: 2, b: 3, c: 2, d: 1 })).toBeUndefined()
})
test('goes on with what was started, unless another one was just used', () => {
  expect(now({ b: 1, c: 1 })).toBe('b')
  expect(now({ a: 1, b: 1 }, 'b')).toBe('c')
  expect(now({ d: 1 }, 'd')).toBe('a')
})
test('takes turns in a superset, and finishes the longer exercise alone', () => {
  expect(now({ a: 2, b: 1 })).toBe('c')
  expect(now({ a: 2, b: 1, c: 1 })).toBe('b')
  expect(now({ a: 2, b: 2, c: 2 })).toBe('b')
})
test('rests after a round, not in the middle of it', () => {
  expect(roundDone(items, log({ a: 1 }), 'a')).toBe(true)
  expect(roundDone(items, log({ b: 1 }), 'b')).toBe(false)
  expect(roundDone(items, log({ b: 1, c: 1 }), 'c')).toBe(true)
  expect(roundDone(items, log({ b: 3, c: 2 }), 'b')).toBe(true)
})
