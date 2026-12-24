import { expect, it } from 'vitest'
import type { WorkoutLog } from '../types'
import { bestsOf, newRecords, oneRepMax } from './records'

const log = (date: string, weight: number, reps: number[], done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'W', items: [], entries: { a: { weight, target: 8, sets: reps.map((r) => ({ reps: r, done })) } },
})

it('guesses one rep', () => {
  expect(oneRepMax(100, 1)).toBe(100)
  expect(oneRepMax(90, 10)).toBeCloseTo(120)
  expect(oneRepMax(50, 20)).toBeUndefined()
  expect(oneRepMax(0, 5)).toBeUndefined()
})
it('keeps the day a best was first reached', () => {
  const a = bestsOf([log('2026-12-02', 60, [8]), log('2026-12-01', 60, [8]), log('2026-12-03', 90, [8], false)]).get('a')!
  expect(a.weight).toEqual({ value: 60, reps: 8, date: '2026-12-01' })
  expect(a.oneRepMax!.date).toBe('2026-12-01')
})
it('finds new records, but not on the first day', () => {
  const logs = [log('2026-12-01', 60, [8])]
  const entry = (weight: number, reps: number) => log('', weight, [reps]).entries.a
  const before = bestsOf(logs, '2026-12-02').get('a')
  expect(newRecords(bestsOf(logs, '2026-12-01').get('a'), entry(60, 8))).toEqual([])
  expect(newRecords(before, entry(60, 8))).toEqual([])
  expect(newRecords(before, entry(60, 9))).toEqual(['oneRepMax'])
  expect(newRecords(before, entry(62.5, 8))).toEqual(['weight', 'oneRepMax'])
  expect(newRecords(bestsOf([log('2026-12-01', 0, [8])]).get('a'), entry(0, 9))).toEqual(['reps'])
})
