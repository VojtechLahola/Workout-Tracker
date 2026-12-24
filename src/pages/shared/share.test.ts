import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Exercise, SharedWorkout, Workout } from '../../types'
import { forgetShared, isUpToDate, rememberedShared, rememberShared, shareable, shareUrl, startFromShared } from './share'

const workout: Workout = { id: 'w', name: 'Push day', createdAt: 1, items: [{ exerciseId: 'bench-press', sets: 3, reps: 8 }, { exerciseId: 'gone', sets: 3, reps: 8 }] }
const shared: SharedWorkout = { id: 's', workoutId: 'w', owner: 'u', by: 'Alex', name: 'Push day', items: workout.items, createdAt: 2 }

describe('shareUrl', () => {
  it('works at the root and in a folder', () => {
    expect(shareUrl({ origin: 'https://a.dev', pathname: '/' }, 'x1')).toBe('https://a.dev/#/shared/x1')
    expect(shareUrl({ origin: 'https://a.dev', pathname: '/gym/' }, 'x1')).toBe('https://a.dev/gym/#/shared/x1')
  })
})

describe('isUpToDate', () => {
  it('sees a new name, other sets, another order and another number of exercises', () => {
    const [a, b] = workout.items as [Workout['items'][0], Workout['items'][0]]
    expect(isUpToDate(shared, structuredClone(workout))).toBe(true)
    expect(isUpToDate(shared, { ...workout, name: 'Push' })).toBe(false)
    expect(isUpToDate(shared, { ...workout, items: [{ ...a, sets: 4 }, b] })).toBe(false)
    expect(isUpToDate(shared, { ...workout, items: [b, a] })).toBe(false)
    expect(isUpToDate(shared, { ...workout, items: [a] })).toBe(false)
  })
})

describe('own exercises and supersets', () => {
  const item = (exerciseId: string, withNext?: true) => ({ exerciseId, sets: 3, reps: 8, ...(withNext && { withNext }) })
  const mixed: Workout = { ...workout, items: [item('bench-press', true), item('own-1'), item('squat')] }
  const copy = { ...shared, items: shareable(mixed).items }

  it('leaves own exercises out, and never joins what was not a superset', () => {
    expect(copy.items).toEqual([item('bench-press'), item('squat')])
    expect(shareable({ ...mixed, items: [item('own-1')] }).items).toEqual([])
  })
  it('is up to date without the own exercises, also when they change', () => {
    expect(isUpToDate(copy, mixed)).toBe(true)
    expect(isUpToDate(copy, { ...mixed, items: [...mixed.items, item('own-2')] })).toBe(true)
    expect(isUpToDate(copy, { ...mixed, items: [item('bench-press'), item('own-1')] })).toBe(false)
  })
  it('sees a superset that was made or undone', () => {
    const joined = [item('bench-press', true), item('squat')]
    expect(isUpToDate(copy, { ...mixed, items: joined })).toBe(false)
    expect(isUpToDate({ ...copy, items: joined }, { ...mixed, items: joined })).toBe(true)
  })
  it('keeps supersets in a copy, except with an exercise that is unknown', () => {
    const catalog = new Map([['bench-press', {} as Exercise], ['squat', {} as Exercise]])
    const start = (items: Workout['items']) => startFromShared({ ...shared, items }, catalog).items
    expect(start([item('bench-press', true), item('squat')])).toEqual([item('bench-press', true), item('squat')])
    expect(start([item('bench-press', true), item('gone'), item('squat')])).toEqual([item('bench-press'), item('squat')])
  })
})

describe('startFromShared', () => {
  it('leaves out unknown exercises and keeps the name within 30 characters', () => {
    const catalog = new Map([['bench-press', {} as Exercise]])
    expect(startFromShared(shared, catalog)).toEqual({ from: 'Push day by Alex', name: 'Push day', items: [workout.items[0]] })
    expect(startFromShared({ ...shared, name: 'x'.repeat(60) }, catalog).name).toHaveLength(30)
  })
})

describe('the workout to come back to', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('is kept until it is forgotten', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
    rememberShared('s')
    expect(rememberedShared()).toBe('s')
    forgetShared()
    expect(rememberedShared()).toBeNull()
  })
  it('does not crash when storage is blocked', () => {
    vi.stubGlobal('sessionStorage', undefined)
    rememberShared('s')
    forgetShared()
    expect(rememberedShared()).toBeNull()
  })
})
