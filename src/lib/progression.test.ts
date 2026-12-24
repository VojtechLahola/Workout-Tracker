import { describe, expect, it } from 'vitest'
import type { Exercise, Settings, Workout, WorkoutLog } from '../types'
import { addDays } from './dates'
import { bestLifts, buildPlan, countWorkouts, hitTarget, topWeight } from './progression'

const ex = (id: string, over: Partial<Exercise> = {}): Exercise => ({ id, name: id, muscle: 'Chest', equipment: 'barbell', weighted: true, unit: 'reps', step: 2.5, poses: 2, ...over })
const catalog = new Map([ex('bench'), ex('pullup', { weighted: false })].map((e) => [e.id, e]))
const workout: Workout = { id: 'w', name: 'Push', createdAt: 0, items: [{ exerciseId: 'bench', sets: 2, reps: 8 }] }
const today = '2026-12-23' // a Wednesday
const settings: Pick<Settings, 'week' | 'startWeights'> = { week: [null, null, 'w', null, null, null, null], startWeights: { bench: 60 } }
const log = (date: string, weight: number, reps = [8, 8], done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'Push', items: workout.items, entries: { bench: { weight, target: 8, sets: reps.map((r) => ({ reps: r, done })) } },
})
const plan = (logs: WorkoutLog[], over = {}) => buildPlan({ workouts: [workout], settings, logs, catalog, today, ...over })
const weights = (logs: WorkoutLog[]) => plan(logs).upcoming('bench').map((p) => p.weight)

describe('buildPlan', () => {
  it('starts at the start weight and goes up after three workouts', () => {
    expect(weights([])).toEqual([60, 60, 60, 62.5, 62.5, 62.5, 65, 65])
    expect(plan([]).upcoming('bench')[3]!.increase).toBe(2.5)
  })
  it('counts finished workouts from the log', () => {
    expect(weights([log('2026-12-09', 60), log('2026-12-16', 60)]).slice(0, 3)).toEqual([60, 62.5, 62.5])
  })
  it('starts the count again after missed reps', () => {
    expect(weights([log('2026-12-02', 60), log('2026-12-09', 60), log('2026-12-16', 60, [8, 6])]).slice(0, 4)).toEqual([60, 60, 60, 62.5])
  })
  it('follows the weight that was really lifted', () => {
    expect(weights([log('2026-12-16', 70)]).slice(0, 3)).toEqual([70, 70, 72.5])
  })
  it('ignores exercises that were not finished', () => {
    const p = plan([log('2026-12-16', 80, [8, 8], false)])
    expect(p.history('bench')).toEqual([])
    expect(p.upcoming('bench')[0]!.weight).toBe(60)
  })
  it('counts an unfinished exercise as lifted, without starting the count again', () => {
    const partly = log('2026-12-16', 60)
    partly.entries.bench!.sets[1]!.done = false
    const p = plan([log('2026-12-02', 60), log('2026-12-09', 60), partly])
    expect(p.history('bench')).toHaveLength(3)
    expect(p.upcoming('bench').slice(0, 2).map((x) => x.weight)).toEqual([60, 62.5])
  })
  it('goes down after missed reps three times in a row', () => {
    const missed = ['2026-12-02', '2026-12-09', '2026-12-16'].map((d) => log(d, 60, [8, 6]))
    expect(plan(missed).upcoming('bench')[0]).toMatchObject({ weight: 52.5, increase: 0, lowered: { by: 7.5, why: 'stuck' } })
    expect(weights(missed.slice(1)).at(0)).toBe(60)
    // Lifting the lighter weight counts from there.
    expect(plan([...missed, log(today, 52.5)]).upcoming('bench')[0]!.weight).toBe(52.5)
  })
  it('starts lighter after a long break, only once', () => {
    expect(plan([log('2026-12-02', 60)]).upcoming('bench')[0]!.weight).toBe(60)
    expect(plan([log('2026-12-01', 60)]).upcoming('bench').slice(0, 4).map((x) => x.weight)).toEqual([52.5, 52.5, 52.5, 55])
    expect(plan([log('2026-12-01', 60)]).upcoming('bench')[0]!.lowered!.why).toBe('break')
  })
  it('moves today to history once it is finished', () => {
    const p = plan([log(today, 60)])
    expect(p.days.get(today)!.done).toBe(true)
    expect(p.upcoming('bench')[0]!.date).toBe(addDays(today, 7))
    expect(p.history('bench')).toEqual([{ date: today, weight: 60 }])
    expect(p.nextDay()!.date).toBe('2026-12-30')
  })
  it('keeps body weight exercises at body weight', () => {
    const w = { ...workout, items: [{ exerciseId: 'pullup', sets: 3, reps: 8 }] }
    expect(new Set(plan([], { workouts: [w] }).upcoming('pullup').map((p) => p.weight))).toEqual(new Set([0]))
  })
  it('uses a workout started on a rest day', () => {
    const p = plan([{ date: today, workoutId: 'w', name: 'Push', items: workout.items, entries: {} }], { settings: { ...settings, week: Array(7).fill(null) } })
    expect(p.days.size).toBe(1)
    expect(p.nextDay('w')!.date).toBe(today)
  })
  it('keeps the logged day when its workout is deleted', () => {
    expect(plan([log('2026-12-16', 60)], { workouts: [] }).days.get('2026-12-16')!.name).toBe('Push')
  })
})

it('sums up logs', () => {
  const logs = [log('2026-12-09', 60), log('2026-12-16', 62.5), log('2026-12-17', 90, [8, 8], false)]
  expect(countWorkouts(logs)).toBe(2)
  expect(bestLifts(logs).get('bench')).toBe(62.5)
})

describe('weight per set', () => {
  const entry = (weight: number, sets: [number, number?][]) => ({ weight, target: 8, sets: sets.map(([reps, own]) => ({ reps, done: true, ...(own !== undefined && { weight: own }) })) })
  it('takes the heaviest set as the weight of the day', () => expect(topWeight(entry(80, [[3, 90], [8], [8]]))).toBe(90))
  it('allows lighter sets first, but not later', () => {
    expect(hitTarget(entry(80, [[5, 60], [8], [8]]))).toBe(true)
    expect(hitTarget(entry(80, [[8], [8], [8, 70]]))).toBe(false)
    expect(hitTarget(entry(80, [[8], [7]]))).toBe(false)
  })
})
