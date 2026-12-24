import { expect, it } from 'vitest'
import type { LoggedExercise, WorkoutLog } from '../../types'
import { exerciseDays, kgLifted, setLines } from './setLists'

const mixed: LoggedExercise = { weight: 80, target: 6, sets: [{ reps: 8, done: true, weight: 60 }, { reps: 6, done: true }, { reps: 5, done: true }, { reps: 6, done: false }] }
const log = (date: string, entry: LoggedExercise): WorkoutLog => ({ date, workoutId: 'w', name: 'W', items: [], entries: { bench: entry } })

it('adds up weight times reps of finished sets, each with its own weight', () => {
  expect(kgLifted(mixed)).toBe(60 * 8 + 80 * 11)
})
it('never counts seconds as kg', () => {
  const plank: LoggedExercise = { weight: 10, target: 5, sets: [{ reps: 5, done: true }] }
  expect(kgLifted(plank, 'seconds')).toBe(0)
  expect(exerciseDays([log('2026-12-01', plank)], 'bench', '2026-12-24', 'seconds')[0]).toMatchObject({ total: 0, best: 5 })
  expect(exerciseDays([log('2026-12-01', plank)], 'bench', '2026-12-24', 'seconds')[0]).not.toHaveProperty('oneRepMax')
})
it('lists the days with a finished set, oldest first, and none after today', () => {
  const nothing = { ...mixed, sets: [{ reps: 6, done: false }] }
  const days = exerciseDays([log('2026-12-25', mixed), log('2026-12-08', mixed), log('2026-12-01', mixed), log('2026-12-02', nothing)], 'bench', '2026-12-24')
  expect(days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-08'])
  expect(days[0]).toMatchObject({ weight: 80, best: 8, oneRepMax: 96 })
})
it('writes the sets with their weights, without unfinished ones', () => {
  expect(setLines(mixed)).toEqual(['60 kg for 8 reps', '80 kg for 6, 5 reps'])
  expect(setLines({ weight: 0, target: 1, sets: [{ reps: 1, done: true }] })).toEqual(['1 rep'])
  expect(setLines({ weight: 0, target: 45, sets: [{ reps: 45, done: true }, { reps: 30, done: true }] }, 'seconds')).toEqual(['45, 30 seconds'])
})
