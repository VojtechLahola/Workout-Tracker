import { describe, expect, it } from 'vitest'
import type { LoggedExercise, WorkoutLog } from '../types'
import { addItem, addSet, changeSet, minutesOf, removeItem, removeSet, supersets, swapItem, withTimes } from './logEdit'

const entry = (weight: number, done: boolean[]): LoggedExercise => ({ weight, target: 8, sets: done.map((d) => ({ reps: 8, done: d })) })
const item = (exerciseId: string, withNext = false) => ({ exerciseId, sets: 3, reps: 8, ...(withNext && { withNext: true as const }) })
const log = (over: Partial<WorkoutLog> = {}): WorkoutLog => ({ date: '2026-12-24', workoutId: 'w', name: 'W', items: [item('a', true), item('b'), item('c')], entries: { a: entry(60, [true, false]) }, ...over })
const ids = (l: WorkoutLog) => l.items.map((i) => i.exerciseId).join('')

describe('sets', () => {
  it('gives a new weight to the sets that still come', () => {
    expect(changeSet(entry(60, [true, false, false]), 1, { weight: 65 })).toEqual({ weight: 65, target: 8, sets: [{ reps: 8, done: true, weight: 60 }, { reps: 8, done: false }, { reps: 8, done: false }] })
  })
  it('keeps a finished set and sets with their own weight as they are', () => {
    const e = changeSet(changeSet(entry(60, [false, false, false]), 2, { weight: 40 }), 0, { weight: 70 })
    expect(e.weight).toBe(70)
    expect(e.sets.map((s) => s.weight)).toEqual([undefined, undefined, 40])
  })
  it('changes reps of one set only', () => expect(changeSet(entry(60, [false, false]), 1, { reps: 5 }).sets.map((s) => s.reps)).toEqual([8, 5]))
  it('adds and removes sets, but keeps one', () => {
    expect(addSet(entry(60, [true])).sets).toEqual([{ reps: 8, done: true }, { reps: 8, done: false }])
    expect(removeSet(entry(60, [true]), 0).sets).toHaveLength(1)
  })
})

describe('exercises of one day', () => {
  it('adds, swaps and removes', () => {
    expect(ids(addItem(log(), item('d')))).toBe('abcd')
    expect(addItem(log(), item('b'))).toEqual(log())
    const swapped = swapItem(log(), 'a', item('d'))
    expect(ids(swapped)).toBe('dbc')
    expect(swapped.items[0]!.withNext).toBe(true)
    expect(swapped.entries).toEqual({})
    expect(ids(removeItem(log(), 'a'))).toBe('bc')
    // a stays alone. It does not become a superset with c.
    expect(removeItem(log(), 'b').items[0]!.withNext).toBeUndefined()
  })
  it('groups supersets', () => expect(supersets(log().items).map((g) => g.length)).toEqual([2, 1]))
})

it('keeps the time of the first and the last set', () => {
  const more = log({ entries: { a: entry(60, [true, true]) } })
  const first = withTimes(log(), more, 1000)
  expect([first.startedAt, first.endedAt]).toEqual([1000, 1000])
  expect(withTimes(more, log({ startedAt: 5 }), 9000).endedAt).toBeUndefined()
  expect(minutesOf({ ...first, endedAt: 1000 + 45 * 60_000 })).toBe(45)
  expect(minutesOf({ ...first, endedAt: 1000 + 9 * 3_600_000 })).toBeUndefined()
})
