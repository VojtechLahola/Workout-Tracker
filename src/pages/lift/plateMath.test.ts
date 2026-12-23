import { expect, test } from 'vitest'
import { plateList, platesFor } from './plateMath'

test('loads the heaviest plates first', () => {
  expect(platesFor(82.5, 20)).toEqual({ total: 82.5, side: [25, 5, 1.25] })
  expect(platesFor(60, 20)).toEqual({ total: 60, side: [20] })
  expect(platesFor(60, 15)).toEqual({ total: 60, side: [20, 2.5] })
  expect(platesFor(180, 20)!.side).toEqual([25, 25, 25, 5])
})
test('just the bar, and lighter than the bar', () => {
  expect(platesFor(20, 20)).toEqual({ total: 20, side: [] })
  expect(platesFor(17.5, 20)).toBeNull()
  expect(platesFor(17.5, 10)).toEqual({ total: 17.5, side: [2.5, 1.25] })
})
test('gives the nearest weight that can be made', () => {
  expect(platesFor(81, 20)!.total).toBe(80)
  expect(platesFor(82, 20)!.total).toBe(82.5)
  expect(platesFor(81.25, 20)!.total).toBe(80)
  expect(platesFor(20.5, 20)).toEqual({ total: 20, side: [] })
})
test('every weight the site suggests adds up', () => {
  for (let weight = 20; weight <= 999; weight += 2.5) {
    const { total, side } = platesFor(weight, 20)!
    expect(total).toBe(weight)
    expect(20 + 2 * side.reduce((a, b) => a + b, 0)).toBe(weight)
  }
})
test('writes the plates down', () => {
  expect(plateList([20, 10, 1.25])).toBe('20 + 10 + 1.25')
  expect(plateList([20, 20])).toBe('20 + 20')
  expect(plateList([25, 25, 25, 5])).toBe('3 × 25 + 5')
})
