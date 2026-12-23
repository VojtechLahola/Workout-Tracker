import { describe, expect, it } from 'vitest'
import { addDays } from '../../lib/dates'
import { changeText, dayText, isFrequent, isMeasuringDay, lastDays, merge, monthAgo, pointsOf, rangesFor, readTyped, weekAverage } from './measures'

const today = '2026-12-23'
const daily = (count: number, value = (i: number) => 80 + i) =>
  Array.from({ length: count }, (_, i) => ({ date: addDays(today, i - count + 1), value: value(i) }))

describe('readTyped', () => {
  it('reads a comma and a point', () => {
    expect(readTyped({ weight: '80,5', waist: ' 84.25 ' })).toEqual({ changes: { weight: 80.5, waist: 84.25 }, errors: {} })
  })
  it('takes an empty field as removed and leaves out untouched fields', () => {
    const { changes } = readTyped({ weight: '' })
    expect('weight' in changes).toBe(true)
    expect(changes.weight).toBeUndefined()
    expect('waist' in changes).toBe(false)
  })
  it('explains what is wrong', () => {
    expect(readTyped({ weight: '805' }).errors.weight).toBe('Body weight must be between 20 and 400 kg.')
    expect(readTyped({ arm: '0' }).errors.arm).toBe('Upper arm must be between 10 and 300 cm.')
    for (const bad of ['-80', '8e1', 'abc', '80.123', '1,000.5']) expect(readTyped({ weight: bad }).errors.weight).toMatch(/Type a number/)
  })
  it('accepts the limits', () => {
    expect(readTyped({ weight: '20', hips: '300' }).errors).toEqual({})
  })
})

describe('merge', () => {
  const saved = { date: today, weight: 80, waist: 84 }
  it('keeps the values that did not change', () => {
    expect(merge(today, saved, { weight: 79 })).toEqual({ date: today, weight: 79, waist: 84 })
  })
  it('leaves a removed value out completely', () => {
    expect(Object.keys(merge(today, saved, { waist: undefined })!)).toEqual(['date', 'weight'])
  })
  it('gives null when nothing is left', () => {
    expect(merge(today, { date: today, weight: 80 }, { weight: undefined })).toBeNull()
    expect(merge(today, undefined, {})).toBeNull()
  })
})

it('allows today and earlier days only', () => {
  expect(isMeasuringDay(today, today)).toBe(true)
  expect(isMeasuringDay('2026-12-24', today)).toBe(false)
  expect(isMeasuringDay('0002-12-20', today)).toBe(false)
  expect(isMeasuringDay('', today)).toBe(false)
})

it('takes only the days that have the measure', () => {
  expect(pointsOf([{ date: '2026-12-01', weight: 80 }, { date: '2026-12-02', waist: 84 }], 'waist')).toEqual([{ date: '2026-12-02', value: 84 }])
})

describe('monthAgo', () => {
  it('takes the value closest to 30 days ago', () => {
    expect(monthAgo(daily(60), today)?.date).toBe('2026-11-23')
    expect(monthAgo([{ date: '2026-11-18', value: 82 }, { date: '2026-12-20', value: 80 }], today)?.value).toBe(82)
  })
  it('gives nothing without a value near it or without a recent one', () => {
    expect(monthAgo(daily(10), today)).toBeUndefined()
    expect(monthAgo([{ date: '2026-01-01', value: 82 }, { date: today, value: 80 }], today)).toBeUndefined()
    expect(monthAgo([{ date: '2026-11-23', value: 82 }, { date: '2026-12-02', value: 80 }], today)).toBeUndefined()
    expect(monthAgo([], today)).toBeUndefined()
  })
})

it('writes a change without rounding noise', () => {
  expect(changeText(80.1, 80.4, 'kg')).toBe('+0.3 kg')
  expect(changeText(84, 82.5, 'cm')).toBe('−1.5 cm')
  expect(changeText(80, 80, 'kg')).toBe('No change')
})

describe('ranges', () => {
  it('offers only what makes a difference', () => {
    expect(rangesFor(daily(20), today)).toEqual([])
    expect(rangesFor(daily(100), today).map((r) => r.name)).toEqual(['1 month', '3 months', 'All'])
    expect(rangesFor([{ date: '2026-01-01', value: 1 }, { date: today, value: 2 }], today)).toEqual([])
  })
  it('cuts by days', () => {
    expect(lastDays(daily(100), 31, today)).toHaveLength(32)
  })
})

describe('weekAverage', () => {
  it('averages 7 days, and fewer at the start', () => {
    expect(weekAverage(daily(8)).map((p) => p.value)).toEqual([80, 80.5, 81, 81.5, 82, 82.5, 83, 84])
  })
  it('does not reach over a gap', () => {
    expect(weekAverage([{ date: '2026-12-01', value: 90 }, { date: '2026-12-08', value: 80 }])[1]!.value).toBe(80)
  })
  it('is for frequent values', () => {
    expect(isFrequent(daily(10))).toBe(true)
    expect(isFrequent(daily(9))).toBe(false)
    expect(isFrequent(Array.from({ length: 20 }, (_, i) => ({ date: addDays('2026-01-01', i * 7), value: 80 })))).toBe(false)
  })
})

it('names another year', () => {
  expect(dayText('2026-03-03', today)).toBe('3 Mar')
  expect(dayText('2025-03-03', today, true)).toBe('Mon 3 Mar 2025')
})
