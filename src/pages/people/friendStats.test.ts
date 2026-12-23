import { expect, it } from 'vitest'
import type { WorkoutLog } from '../../types'
import { agoLabel, byCount, commonExercises, compareLifts, finishedLogs, heaviestLifts, streakText, whenLabel, workoutsThisWeek } from './friendStats'

const log = (date: string, weights: Record<string, number>, done = true): WorkoutLog => ({
  date, workoutId: 'w', name: 'Workout', items: [],
  entries: Object.fromEntries(Object.entries(weights).map(([id, weight]) => [id, { weight, target: 5, sets: [{ reps: 5, done }] }])),
})

it('puts the exercise both did most first', () => {
  const mine = [log('2026-12-01', { bench: 60, squat: 90 }), log('2026-12-03', { bench: 60 }), log('2026-12-05', { bench: 60, squat: 90 })]
  const theirs = [log('2026-12-01', { bench: 50, squat: 80 }), log('2026-12-02', { squat: 80 })]
  expect(commonExercises(mine, theirs)).toEqual(['squat', 'bench'])
})

it('leaves out unfinished, unshared and body weight exercises', () => {
  const mine = [log('2026-12-01', { plank: 0, bench: 60 }), log('2026-12-02', { squat: 90 }, false)]
  const theirs = [log('2026-12-01', { plank: 0, squat: 80, row: 40 })]
  expect(commonExercises(mine, theirs)).toEqual([])
})

it('lists finished workouts newest first', () => {
  const logs = [log('2026-12-01', { a: 1 }), log('2026-12-02', { a: 1 }, false), log('2026-12-03', { a: 1 })]
  expect(finishedLogs(logs).map((l) => l.date)).toEqual(['2026-12-03', '2026-12-01'])
})

it('names close days', () => {
  expect(whenLabel('2026-12-22', '2026-12-23')).toBe('yesterday')
  expect(whenLabel('2026-12-21', '2026-12-23')).toBe('Mon 21 Dec')
})

it('says how long ago a workout was', () => {
  expect(agoLabel('2026-12-24', '2026-12-23')).toBe('today')
  expect(agoLabel('2026-12-22', '2026-12-23')).toBe('yesterday')
  expect(agoLabel('2026-12-20', '2026-12-23')).toBe('3 days ago')
  expect(agoLabel('2026-12-06', '2026-12-23')).toBe('Sun 6 Dec')
})

it('counts finished workouts from Monday on', () => {
  const logs = [log('2026-12-20', { a: 1 }), log('2026-12-21', { a: 1 }), log('2026-12-22', { a: 1 }, false), log('2026-12-23', { a: 1 })]
  expect(workoutsThisWeek(logs, '2026-12-23')).toBe(2)
})

it('puts the most workouts first and keeps the order of equals', () => {
  const people = [{ name: 'You', count: 1 }, { name: 'Alex', count: 3 }, { name: 'Sam', count: 1 }]
  expect(byCount(people).map((p) => p.name)).toEqual(['Alex', 'You', 'Sam'])
})

it('compares the best lift, not the last one', () => {
  const mine = [log('2026-12-01', { bench: 80 }), log('2026-12-08', { bench: 70 })]
  expect(compareLifts(mine, [log('2026-12-02', { bench: 60, squat: 90 })])).toEqual([{ id: 'bench', me: 80, them: 60 }])
})

it('lists the heaviest lifts without body weight', () => {
  expect(heaviestLifts([log('2026-12-01', { plank: 0, bench: 60, squat: 90 })])).toEqual([{ id: 'squat', weight: 90 }, { id: 'bench', weight: 60 }])
})

it('puts your streak next to the streak of a friend', () => {
  const theirs = [log('2026-12-15', { a: 1 }), log('2026-12-22', { a: 1 })]
  expect(streakText(theirs, [log('2026-12-15', { a: 1 })], '2026-12-23')).toBe('Streak: 2 weeks, yours: 1')
  expect(streakText(theirs.slice(1), [], '2026-12-23')).toBe('Streak: 1 week, yours: 0')
  expect(streakText([log('2026-12-01', { a: 1 })], theirs, '2026-12-23')).toBe('')
})
