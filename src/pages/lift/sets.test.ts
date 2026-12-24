import { expect, test } from 'vitest'
import type { LoggedExercise } from '../../types'
import { setsText, typeWeight, weightsOf } from './sets'

const entry = (weights: number[], done = 0): LoggedExercise => ({ weight: weights[0]!, target: 8, sets: weights.map((weight, i) => ({ reps: 8, done: i < done, weight })) })
const typed = (e: LoggedExercise, index: number, keys: number[], every = false) => {
  const before = { weights: weightsOf(e), every }
  return keys.reduce((now, w) => typeWeight(now, before, index, w), e)
}

test('typing one key at a time ends the same as typing at once', () => {
  // 12 is typed on the way to 12.5 and must not catch the set that is really 12.
  expect(weightsOf(typed(entry([10, 12, 14]), 0, [1, 12, 12.5]))).toEqual([12.5, 12, 14])
})
test('sets after it follow, finished ones do not', () => {
  expect(weightsOf(typed(entry([60, 60, 60, 60], 2), 2, [6, 65]))).toEqual([60, 60, 65, 65])
})
test('the first weight ever is for every set', () => {
  const after = typed(entry([0, 0, 0]), 1, [4, 40], true)
  expect(after.weight).toBe(40)
  expect(weightsOf(after)).toEqual([40, 40, 40])
})
test('a finished exercise changes as a whole, but keeps its build-up', () => {
  expect(weightsOf(typed(entry([40, 60, 60], 3), 1, [6, 62.5], true))).toEqual([40, 62.5, 62.5])
})
test('keeps a tick that came while typing', () => {
  const e = entry([60, 60])
  const ticked = { ...e, sets: e.sets.map((s, i) => ({ ...s, done: i === 0 })) }
  expect(typeWeight(ticked, { weights: [60, 60], every: false }, 0, 62.5).sets[0]!.done).toBe(true)
})
test('writes sets in one line', () => {
  expect(setsText(entry([60, 60, 62.5, 70], 3), 'reps', String)).toBe('60\u00a0kg: 8, 8; 62.5\u00a0kg: 8')
  expect(setsText(entry([0, 0], 2), 'seconds', String)).toBe('8, 8 seconds')
})
