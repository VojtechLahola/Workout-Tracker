import { expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { buildPlan } from '../../lib/progression'
import type { Exercise, Week, Workout } from '../../types'
import { forecastGoal, goalShare, parseWeight, weekdaysOf } from './goalForecast'
import { comingLifts } from './lifts'

const today = '2026-12-23' // a Wednesday
const catalog = new Map<string, Exercise>([['bench', { id: 'bench', name: 'Bench', muscle: 'Chest', equipment: '', weighted: true, unit: 'reps', step: 2.5, poses: 1 }]])
const workouts: Workout[] = [{ id: 'push', name: 'Push', createdAt: 0, items: [{ exerciseId: 'bench', sets: 3, reps: 8 }] }]
const once: Week = [null, null, 'push', null, null, null, null]
const twice: Week = ['push', null, 'push', null, null, null, null]
const forecast = (goal: number, week: Week = once, step = 2.5, start = 50) => {
  const plan = buildPlan({ workouts, logs: [], catalog, today, settings: { week, startWeights: { bench: start } } })
  return forecastGoal({ goal, coming: comingLifts(plan, 'bench'), weekdays: weekdaysOf(week, workouts, 'bench'), step })
}

it('takes the day from the plan when the goal is near', () => {
  expect(forecast(52.5)).toEqual({ kind: 'date', date: addDays(today, 21) })
  expect(forecast(51)).toEqual({ kind: 'date', date: addDays(today, 21) })
})
it('counts on after the plan by three workouts for each step', () => {
  // 10 steps of 3 workouts, one a week.
  expect(forecast(75)).toEqual({ kind: 'date', date: addDays(today, 30 * 7) })
})
it('is there twice as fast with two days a week', () => {
  expect(forecast(75, twice)).toEqual({ kind: 'date', date: addDays(today, 15 * 7) })
})
it('gives the same date as a plan that starts later', () => {
  const later = buildPlan({ workouts, logs: [], catalog, today: addDays(today, 42), settings: { week: once, startWeights: { bench: 55 } } })
  const near = comingLifts(later, 'bench').find((l) => l.item.weight >= 60)!
  expect(forecast(60)).toEqual({ kind: 'date', date: near.day.date })
})
it('says so when there is no date', () => {
  expect(forecast(75, Array(7).fill(null))).toEqual({ kind: 'unplanned' })
  expect(forecast(900)).toEqual({ kind: 'far' })
  expect(forecast(90, once, 0)).toEqual({ kind: 'still' })
})
it('measures the way from the first weight', () => {
  expect(goalShare(50, 60, 90)).toBe(0.25)
  expect(goalShare(50, 45, 90)).toBe(0)
  expect(goalShare(90, 90, 90)).toBe(1)
})
it('reads weights with a comma or a point', () => {
  expect(parseWeight(' 82,5 ')).toBe(82.5)
  expect(parseWeight('100')).toBe(100)
  for (const bad of ['', '0', '-5', '1000', 'abc', '8.123']) expect(parseWeight(bad)).toBeUndefined()
})
