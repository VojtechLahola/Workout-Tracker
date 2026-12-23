import { expect, test } from 'vitest'
import { clock, secondsLeft } from './rest'

const rest = { end: 100_000, total: 90 }

test('counts down to the end, in whole seconds', () => {
  expect(secondsLeft(rest, 10_000)).toBe(90)
  expect(secondsLeft(rest, 98_500)).toBe(2)
  expect(secondsLeft(rest, 100_000)).toBe(0)
})
test('is over after a sleep, and forgotten after five minutes', () => {
  expect(secondsLeft(rest, 160_000)).toBe(0)
  expect(secondsLeft(rest, 400_000)).toBeNull()
  expect(secondsLeft(null, 0)).toBeNull()
})
test('never shows more than the whole rest, even when the clock was set back', () => {
  expect(secondsLeft(rest, -500_000)).toBe(90)
})
test('writes minutes and seconds', () => {
  expect(clock(90)).toBe('1:30')
  expect(clock(5)).toBe('0:05')
})
