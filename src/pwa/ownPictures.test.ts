import { expect, it } from 'vitest'
import type { Exercise, Workout, WorkoutLog } from '../types'
import { ownPictures } from './ownPictures'

const exercise = (id: string, poses: 1 | 2, own?: true): [string, Exercise] =>
  [id, { id, name: id, muscle: 'Legs', equipment: '', weighted: true, unit: 'reps', step: 2.5, poses, ...(own && { own }) }]
const catalog = new Map([exercise('squat', 2), exercise('plank', 1), exercise('own-1', 1, true)])
const items = (...ids: string[]) => ids.map((exerciseId) => ({ exerciseId, sets: 3, reps: 8 }))

it('lists every pose once, and skips exercises without a picture', () => {
  const workouts: Workout[] = [{ id: 'a', name: 'A', createdAt: 1, items: items('squat', 'own-1', 'gone') }]
  const logs: WorkoutLog[] = [{ date: '2026-12-01', workoutId: 'a', name: 'A', items: items('squat', 'plank'), entries: {} }]
  expect(ownPictures(workouts, logs, catalog)).toEqual([
    './exercises/img/squat-main.webp', './exercises/img/squat-start.webp', './exercises/img/plank-main.webp',
  ])
  expect(ownPictures([], [], catalog)).toEqual([])
})
