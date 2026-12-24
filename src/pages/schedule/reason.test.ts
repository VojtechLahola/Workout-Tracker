import { expect, test } from 'vitest'
import type { Exercise } from '../../types'
import type { PlannedExercise } from '../../lib/progression'
import { recordLabel, weightReason } from './reason'

const bench: Exercise = { id: 'bench', name: 'Bench', muscle: 'Chest', equipment: 'barbell', weighted: true, unit: 'reps', step: 2.5, poses: 2 }
const plan = (p: Partial<PlannedExercise>): PlannedExercise => ({ exerciseId: 'bench', sets: 3, reps: 8, weight: 80, increase: 0, wins: 0, done: false, ...p })
const known = { first: false, certain: true }

test('says how many workouts are left before the weight goes up', () => {
  expect(weightReason(plan({ wins: 0 }), bench, known)).toBe('Same weight as last time. Finish every rep in this workout and the next 2, and you move up to 82.5 kg.')
  expect(weightReason(plan({ wins: 1 }), bench, known)).toContain('this workout and the next one, and')
  expect(weightReason(plan({ wins: 2 }), bench, known)).toContain('Finish every rep this time, and you move up to 82.5 kg.')
})
test('explains an increase, and says when it is only a forecast', () => {
  expect(weightReason(plan({ increase: 2.5 }), bench, known)).toMatch(/^Up 2.5 kg, because you finished every rep 3 times in a row\./)
  expect(weightReason(plan({ increase: 2.5 }), bench, { first: false, certain: false })).toMatch(/^Up 2.5 kg, if you finish every rep until then\./)
})
test('start weights and body weight', () => {
  expect(weightReason(plan({}), bench, { first: true, certain: true })).toMatch(/^This is your start weight\./)
  const pullUp = { ...bench, weighted: false }
  expect(weightReason(plan({ weight: 0 }), pullUp, known)).toMatch(/do not go up by themselves/)
  expect(weightReason(plan({ weight: 5 }), pullUp, known)).toContain('move up to 7.5 kg')
})
test('names records', () => {
  expect(recordLabel(['weight', 'oneRepMax'])).toBe('Heaviest weight and strongest set')
  expect(recordLabel(['reps'], 'seconds')).toBe('Longest hold')
})
