import { expect, test } from 'vitest'
import { runningTime } from './time'

test('writes minutes, and hours when there are any', () => {
  expect(runningTime(-5)).toBe('0:00')
  expect(runningTime(245_900)).toBe('4:05')
  expect(runningTime(3_723_000)).toBe('1:02:03')
  expect(runningTime(6 * 3_600_000)).toBeUndefined()
})
