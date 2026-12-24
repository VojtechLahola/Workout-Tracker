import { describe, expect, it } from 'vitest'
import type { Exercise } from '../../types'
import { searchExercises } from './search'

const exercise = (name: string, equipment: string): Exercise => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, equipment, muscle: 'Chest', weighted: true, unit: 'reps', step: 2.5, poses: 2 })
const pullUp = exercise('Pull-up', 'pull up bar')
const bench = exercise('Dumbbell bench press', 'dumbbell')
const pushUp = exercise('Push-up', 'bodyweight')
const matches = (e: Exercise, query: string) => searchExercises([e], query).length === 1

describe('exercise search', () => {
  it.each(['pull up', 'pull-up', 'pullup', 'Pull ups', 'pullups', 'up pull', ''])('finds the pull-up with "%s"', (q) => expect(matches(pullUp, q)).toBe(true))
  it.each(['bench db', 'press bench', 'dumbell', 'chest press', 'dumb'])('finds the dumbbell bench press with "%s"', (q) => expect(matches(bench, q)).toBe(true))
  it('finds equipment written another way', () => expect(matches(pushUp, 'body weight')).toBe(true))
  it('leaves out what does not fit', () => {
    expect(matches(bench, 'bench barbell')).toBe(false)
    expect(matches(pushUp, 'pull up')).toBe(false)
  })
  it('does not search the random id of an own exercise', () => {
    const own: Exercise = { ...exercise('Sled drag', 'other'), id: 'own-beef-12', own: true }
    expect(matches(own, 'beef')).toBe(false)
    expect(matches(own, 'sled')).toBe(true)
  })
  it('puts matching names before matching equipment', () => {
    const legRaise = exercise('Hanging leg raise', 'pull up bar')
    expect(searchExercises([legRaise, bench, pullUp], 'pull up')).toEqual([pullUp, legRaise])
  })
})
