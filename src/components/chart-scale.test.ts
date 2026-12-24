import { describe, expect, it } from 'vitest'
import { addDays } from '../lib/dates'
import { dateTicks, placeLabels, valueTicks } from './chart-scale'

describe('valueTicks', () => {
  it('uses round steps around the data', () => {
    expect(valueTicks([75, 95])).toEqual([70, 75, 80, 85, 90, 95, 100])
  })
  it('uses fewer lines on a small screen', () => {
    expect(valueTicks([75, 95], 3)).toEqual([70, 80, 90, 100])
  })
  it('works from one light weight to very different weights', () => {
    expect(valueTicks([2])).toEqual([0, 2, 4])
    expect(valueTicks([300, 300])).toEqual([298, 300, 302])
    for (const values of [[0], [0, 2.5], [2, 300], [61.25, 63.75], [0, 1500]]) {
      const ticks = valueTicks(values)
      expect(ticks[0]).toBeGreaterThanOrEqual(0)
      expect(ticks[0]).toBeLessThanOrEqual(Math.min(...values))
      expect(ticks.at(-1)).toBeGreaterThan(Math.max(...values))
      expect(ticks.length).toBeLessThanOrEqual(7)
    }
  })
})

it('keeps to a few steps for large totals', () => {
  for (const most of [3, 4]) expect(valueTicks([1200, 48_000], most).length).toBeLessThanOrEqual(7)
})

describe('dateTicks', () => {
  it('labels each month when there is room', () => {
    expect(dateTicks('2026-10-05', '2027-02-15', 54, 800).map((t) => t.text)).toEqual(['Oct', 'Nov', 'Dec', 'Jan', 'Feb'])
  })
  it('labels days on a short range and one label on a single day', () => {
    expect(dateTicks('2026-12-01', '2026-12-23', 54, 300).map((t) => t.text)).toEqual(['1 Dec', '23 Dec'])
    expect(dateTicks('2026-12-23', '2026-12-23', 54, 300)).toHaveLength(1)
  })
  it('never lets labels collide or leave the graph', () => {
    for (const width of [240, 330, 960]) {
      for (const days of [20, 34, 35, 60, 200, 400, 1200, 4000]) {
        for (const from of ['2020-01-31', '2022-12-02']) {
          const ticks = dateTicks(from, addDays(from, days), 54, width)
          expect(ticks.length).toBeGreaterThan(0)
          ticks.forEach((t, i) => {
            expect(t.x).toBeGreaterThanOrEqual(54)
            expect(t.x).toBeLessThanOrEqual(width - 32)
            if (i) expect(t.x - ticks[i - 1]!.x).toBeGreaterThan(44)
          })
        }
      }
    }
  })
  it('shows years over a long time', () => {
    expect(dateTicks('2022-03-01', '2026-12-01', 54, 330).map((t) => t.text)).toContain('2025')
  })
})

describe('placeLabels', () => {
  const area = { left: 0, right: 300, top: 20, bottom: 280 }
  it('keeps two labels at the same point apart and inside the graph', () => {
    const [a, b] = placeLabels([{ x: 290, y: 100, width: 90 }, { x: 290, y: 101, width: 90 }], [], area)
    expect(Math.abs(a!.y - b!.y)).toBeGreaterThanOrEqual(18)
    expect(Math.max(a!.x, b!.x)).toBeLessThanOrEqual(300)
  })
  it('goes below a line that comes down from above', () => {
    const [a] = placeLabels([{ x: 290, y: 150, width: 60 }], [[{ x: 200, y: 60 }, { x: 290, y: 150 }]], area)
    expect(a!.y).toBeGreaterThan(150)
  })
})
