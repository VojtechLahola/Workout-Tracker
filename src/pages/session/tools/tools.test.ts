import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Exercise, WorkoutItem, WorkoutLog } from '../../../types'
import { equipmentGroup } from '../../build/equipment'
import { keepItems } from '../../../lib/logEdit'
import { movedItems, newItem, replacement, setsDone } from './change'
import { restChoices, restLabel, stepChoices, withChoice } from './choices'
import { similarExercises } from './similar'
import { warmUpSets } from './warmUpSets'

const all = JSON.parse(readFileSync('public/exercises/catalog.json', 'utf8')) as Exercise[]
const get = (id: string) => all.find((e) => e.id === id)!
const like = (id: string, without: string[] = []) => similarExercises(get(id), all, new Set(without))

describe('similarExercises', () => {
  it('gives six exercises for the same muscle, with other equipment first', () => {
    const found = like('bench-press')
    expect(found).toHaveLength(6)
    expect(found.every((e) => e.muscle === 'Chest' && e.id !== 'bench-press')).toBe(true)
    expect(found[0]!.id).toBe('incline-db-press')
    expect(equipmentGroup(found[0]!.equipment)).not.toBe('Barbell')
  })
  it('keeps to the same movement: no triceps for a curl', () => {
    expect(like('barbell-curl').every((e) => /curl/i.test(e.name))).toBe(true)
    expect(like('tricep-pushdown').some((e) => /curl/i.test(e.name))).toBe(false)
  })
  it('has at most two with the same kind of equipment', () => {
    const groups = like('squat').slice(0, 4).map((e) => equipmentGroup(e.equipment))
    expect(groups.every((g) => groups.filter((x) => x === g).length <= 2)).toBe(true)
  })
  it('leaves out what is already in the workout', () => expect(like('bench-press', ['incline-db-press']).some((e) => e.id === 'incline-db-press')).toBe(false))
  it('gives popular ones when the name says nothing', () => {
    expect(similarExercises({ ...get('squat'), id: 'own-1', name: 'Legs of doom', own: true }, all, new Set()).some((e) => e.id === 'leg-press')).toBe(true)
  })
  it('finds something for every exercise', () => expect(all.filter((e) => similarExercises(e, all, new Set()).length < 6)).toEqual([]))
  it('is empty when there is nothing else', () => expect(similarExercises(get('squat'), [get('squat')], new Set())).toEqual([]))
})

describe('replacement', () => {
  const item: WorkoutItem = { exerciseId: 'a', sets: 4, reps: 8 }
  it('keeps sets and reps', () => expect(replacement(item, 'reps', get('squat'))).toEqual({ exerciseId: 'squat', sets: 4, reps: 8 }))
  it('turns reps into seconds', () => {
    expect(replacement(item, 'reps', get('plank'))).toEqual({ exerciseId: 'plank', sets: 4, reps: 30 })
    expect(replacement({ ...item, reps: 1 }, 'reps', get('plank')).reps).toBe(10)
    expect(replacement({ ...item, reps: 100 }, 'reps', get('plank')).reps).toBe(120)
  })
  it('turns seconds into reps', () => {
    expect(replacement({ ...item, reps: 45 }, 'seconds', get('squat')).reps).toBe(11)
    expect(replacement({ ...item, reps: 600 }, 'seconds', get('squat')).reps).toBe(30)
    expect(replacement({ ...item, reps: 5 }, 'seconds', get('squat')).reps).toBe(3)
  })
  it('has usual sets for a new exercise', () => {
    expect(newItem(get('squat'))).toEqual({ exerciseId: 'squat', sets: 3, reps: 8 })
    expect(newItem(get('plank')).reps).toBe(30)
  })
})

describe('changing the order', () => {
  /** "ab+cd": b and c are a superset. */
  const items = (text: string) => [...text].flatMap((c, i): WorkoutItem[] => (c === '+' ? [] : [{ exerciseId: c, sets: 3, reps: 8, ...(text[i + 1] === '+' && { withNext: true as const }) }]))
  const text = (list: WorkoutItem[] | null) => list && list.map((i) => i.exerciseId + (i.withNext ? '+' : '')).join('')
  it('moves one place', () => {
    expect(text(movedItems(items('abc'), 'a', 1))).toBe('bac')
    expect(text(movedItems(items('abc'), 'c', -1))).toBe('acb')
  })
  it('stops at the ends', () => {
    expect(movedItems(items('abc'), 'a', -1)).toBeNull()
    expect(movedItems(items('abc'), 'c', 1)).toBeNull()
    expect(movedItems(items('abc'), 'x', 1)).toBeNull()
  })
  it('keeps supersets together', () => {
    expect(text(movedItems(items('a+bc'), 'a', 1))).toBe('b+ac')
    expect(text(movedItems(items('a+bc'), 'b', 1))).toBe('ca+b')
    expect(text(movedItems(items('a+bc'), 'c', -1))).toBe('ca+b')
  })
  it('does not link the exercises around a removed one', () => {
    expect(text(keepItems(items('a+bc'), (i) => i.exerciseId !== 'b'))).toBe('ac')
    expect(text(keepItems(items('a+b+c'), (i) => i.exerciseId !== 'b'))).toBe('a+c')
    expect(text(keepItems(items('ab+c'), (i) => i.exerciseId !== 'c'))).toBe('ab')
  })
  it('counts the sets that would be lost', () => {
    const log: WorkoutLog = { date: '2026-12-24', workoutId: 'w', name: 'W', items: items('ab'), entries: { a: { weight: 10, target: 8, sets: [{ reps: 8, done: true }, { reps: 8, done: false }] } } }
    expect([setsDone(log, 'a'), setsDone(log, 'b'), setsDone(undefined, 'a')]).toEqual([1, 0, 0])
  })
})

describe('warmUpSets', () => {
  const sets = (id: string, weight: number) => warmUpSets(get(id), weight).map((s) => `${s.weight}x${s.reps}`)
  it('starts with the empty bar', () => {
    expect(sets('bench-press', 100)).toEqual(['20x10', '50x8', '70x5', '85x2'])
    expect(sets('bench-press', 40)).toEqual(['20x10', '27.5x5', '35x2'])
    expect(sets('bench-press', 47.5)).toEqual(['20x10', '32.5x5', '40x2'])
  })
  it('uses weights that exist', () => {
    expect(sets('incline-db-press', 30)).toEqual(['16x8', '22x5', '26x2'])
    expect(sets('lat-pulldown', 60)).toEqual(['30x8', '42.5x5', '50x2'])
  })
  it('gives nothing for light weights, body weight and holds', () => {
    expect(sets('bench-press', 25)).toEqual([])
    expect(sets('incline-db-press', 10)).toEqual([])
    expect(sets('pull-up', 20)).toEqual([])
    expect(sets('plank', 20)).toEqual([])
    expect(sets('bench-press', 0)).toEqual([])
    expect(sets('bench-press', NaN)).toEqual([])
  })
  it('always gets heavier with fewer reps, and stays below the working weight', () => {
    // Only these three matter, so one exercise of each kind is enough.
    const kinds = new Map(all.map((e) => [`${e.equipment} ${e.weighted} ${e.unit}`, e]))
    for (const e of kinds.values()) for (let weight = 0; weight <= 300; weight += 0.5) {
      const found = warmUpSets(e, weight)
      expect([0, 2, 3, 4]).toContain(found.length)
      expect(found.every((s, i) => s.weight < weight && (!i || (s.weight > found[i - 1]!.weight && s.reps < found[i - 1]!.reps)))).toBe(true)
    }
  })
})

describe('choices', () => {
  it('names a rest', () => expect([30, 60, 90, 300, 0].map(restLabel)).toEqual(['30 s', '1 min', '1 min 30 s', '5 min', 'no rest']))
  it('also offers an unusual saved value', () => {
    expect(restChoices(75)[0]).toBe(75)
    expect(stepChoices(3)[0]).toBe(3)
    expect(restChoices(60)).toEqual(restChoices(undefined))
  })
  it('changes and clears one value', () => {
    expect(withChoice({ a: 1 }, 'b', 0)).toEqual({ a: 1, b: 0 })
    expect(withChoice({ a: 1, b: 2 }, 'b', undefined)).toEqual({ a: 1 })
  })
})
