import { describe, expect, it } from 'vitest'
import type { WorkoutItem } from '../../types'
import { keepItems } from '../../lib/logEdit'
import { countSupersets, moveItem, toggleSuperset } from './order'

/** "a+b c" is a superset of a and b, then c. */
const read = (text: string): WorkoutItem[] =>
  text.split(' ').filter(Boolean).flatMap((group) => group.split('+').map((exerciseId, i, all) => ({ exerciseId, sets: 3, reps: 8, ...(i < all.length - 1 && { withNext: true as const }) })))
const show = (items: WorkoutItem[]) => items.map((i) => i.exerciseId + (i.withNext ? '+' : ' ')).join('').trim()
const move = (text: string, index: number, by: -1 | 1) => show(moveItem(read(text), index, by))

describe('moving an exercise', () => {
  it('swaps places without supersets', () => {
    expect(move('a b c', 0, 1)).toBe('b a c')
    expect(move('a b c', 2, -1)).toBe('a c b')
  })
  it('stops at the ends', () => {
    expect(move('a b+c', 0, -1)).toBe('a b+c')
    expect(move('a b+c', 2, 1)).toBe('a b+c')
  })
  it('stays in its superset when it moves inside of it', () => {
    expect(move('a+b c', 0, 1)).toBe('b+a c')
    expect(move('a+b+c', 2, -1)).toBe('a+c+b')
  })
  it('jumps over a superset of others', () => {
    expect(move('a+b c', 2, -1)).toBe('c a+b')
    expect(move('a b+c d', 0, 1)).toBe('b+c a d')
  })
  it('leaves its superset at the end of it', () => {
    expect(move('a+b c', 1, 1)).toBe('a c b')
    expect(move('a b+c', 1, -1)).toBe('b a c')
    expect(move('a+b+c d', 2, 1)).toBe('a+b d c')
  })
})

describe('leaving out exercises', () => {
  const without = (text: string, id: string) => show(keepItems(read(text), (i) => i.exerciseId !== id))
  it('never joins an exercise with one from outside the superset', () => {
    expect(without('a+b c', 'b')).toBe('a c')
    expect(without('a+b c', 'a')).toBe('b c')
    expect(without('a+b+c d', 'b')).toBe('a+c d')
    expect(without('a+b', 'b')).toBe('a')
  })
  it('repairs a mark on the last exercise', () => {
    expect(keepItems([{ exerciseId: 'a', sets: 1, reps: 1, withNext: true }], () => true)).toEqual([{ exerciseId: 'a', sets: 1, reps: 1 }])
  })
})

it('turns a superset on and off, but not on the last exercise', () => {
  expect(show(toggleSuperset(read('a b c'), 0))).toBe('a+b c')
  expect(show(toggleSuperset(read('a+b+c'), 0))).toBe('a b+c')
  expect(show(toggleSuperset(read('a b'), 1))).toBe('a b')
})
it('counts supersets', () => expect([countSupersets(read('a b')), countSupersets(read('a+b+c d e+f'))]).toEqual([0, 2]))
