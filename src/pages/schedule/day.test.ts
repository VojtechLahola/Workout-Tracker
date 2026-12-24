import { describe, expect, it } from 'vitest'
import type { Exercise, LoggedExercise, Workout, WorkoutLog } from '../../types'
import { addDays } from '../../lib/dates'
import { buildPlan } from '../../lib/progression'
import { aboutTime as time, chooseToday, dayStats, freestyle, isStarted, nextChanges } from './day'

const today = '2026-12-23' // a Wednesday
const exercise = (id: string, more: Partial<Exercise> = {}): Exercise =>
  ({ id, name: id, muscle: 'Chest', equipment: 'Barbell', weighted: true, unit: 'reps', step: 2.5, poses: 1, ...more })
const catalog = new Map([exercise('bench'), exercise('row'), exercise('plank', { weighted: false, unit: 'seconds' })].map((e) => [e.id, e]))
const push: Workout = { id: 'push', name: 'Push', createdAt: 1, items: [{ exerciseId: 'bench', sets: 2, reps: 5 }, { exerciseId: 'plank', sets: 2, reps: 45 }] }
const pull: Workout = { id: 'pull', name: 'Pull', createdAt: 2, items: [{ exerciseId: 'row', sets: 3, reps: 8 }, { exerciseId: 'plank', sets: 2, reps: 45 }] }
const entry = (weight: number, reps: number, ...done: boolean[]): LoggedExercise => ({ weight, target: reps, sets: done.map((d) => ({ reps, done: d })) })
const logOf = (entries: WorkoutLog['entries'], date = today): WorkoutLog => ({ date, workoutId: 'push', name: 'Push', items: push.items, entries })
const planWith = (logs: WorkoutLog[]) =>
  buildPlan({ workouts: [push, pull], logs, catalog, today, settings: { week: [null, null, 'push', null, null, null, null], startWeights: { bench: 60 } } })

const aboutTime = (sets: number, exercises: number) => time(sets, exercises).replaceAll('\u00a0', ' ')

describe('aboutTime', () => {
  it('rounds to 5 minutes and uses hours when it is long', () => {
    expect(aboutTime(16, 5)).toBe('about 45 min')
    expect(aboutTime(1, 1)).toBe('about 5 min')
    expect(aboutTime(22, 5)).toBe('about 1 h')
    expect(aboutTime(28, 5)).toBe('about 1 h 15 min')
  })
})

describe('a day', () => {
  it('counts sets and weight, without holds', () => {
    const log = logOf({ bench: entry(60, 5, true, true), plank: entry(10, 45, true, false) })
    expect(dayStats(planWith([log]).days.get(today)!, log, catalog)).toEqual({ sets: 4, setsDone: 3, lifted: 600, exercises: 2, exercisesDone: 1 })
  })
  it('is started by a ticked set, not by a changed weight', () => {
    expect(isStarted(undefined)).toBe(false)
    expect(isStarted(logOf({ bench: entry(65, 5, false, false) }))).toBe(false)
    expect(isStarted(logOf({ bench: entry(65, 5, true, false) }))).toBe(true)
  })
  it('knows which weights go up next time', () => {
    const all = { bench: entry(60, 5, true, true), plank: entry(0, 45, true, true) }
    const logs = [-14, -7, 0].map((n) => logOf(all, addDays(today, n)))
    const plan = planWith(logs)
    expect(nextChanges(plan, plan.days.get(today)!).up).toEqual([{ exerciseId: 'bench', date: addDays(today, 7), weight: 62.5, increase: 2.5 }])
    const early = planWith(logs.slice(1))
    expect(nextChanges(early, early.days.get(today)!).up).toEqual([])
  })
})

it('lowers a weight that is stuck instead of raising it', () => {
  const missed = { bench: { weight: 60, target: 5, sets: [{ reps: 3, done: true }] } }
  const plan = planWith([-14, -7, 0].map((n) => logOf(missed, addDays(today, n))))
  const { up, down } = nextChanges(plan, plan.days.get(today)!)
  expect(up).toEqual([])
  expect(down).toMatchObject([{ exerciseId: 'bench', weight: 52.5, lowered: { by: 7.5, why: 'stuck' } }])
})

it('starts a freestyle workout with one exercise', () => {
  expect(freestyle(catalog.get('bench')!)).toEqual({ id: 'freestyle', name: 'Freestyle workout', items: [{ exerciseId: 'bench', sets: 3, reps: 8 }] })
  expect(freestyle(catalog.get('plank')!).items[0]!.reps).toBe(30)
})

describe('chooseToday', () => {
  const day = planWith([]).days.get(today)
  it('starts a fresh log when no set is done', () => {
    expect(chooseToday(pull, day, undefined, today)).toMatchObject({ workoutId: 'pull', items: pull.items, entries: {} })
    expect(chooseToday(push, day, undefined, today)).toBeNull()
  })
  it('keeps finished sets and adds only new exercises', () => {
    const log = logOf({ bench: entry(60, 5, true, false) })
    expect(chooseToday(pull, day, log, today)).toEqual({ ...log, name: 'Push and Pull', items: [...push.items, pull.items[0]] })
    expect(chooseToday(push, day, log, today)).toBeNull()
  })
})
