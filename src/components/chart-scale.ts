import type { DateKey } from '../types'
import { dayMonth, daysBetween, toTime } from '../lib/dates'

/** Round values for the y axis, lowest first. The data lies between the first and the last. `most` limits how many steps the data covers. */
export function valueTicks(values: number[], most = 4): number[] {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const step = [2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000].find((s) => (max - min) / s <= most) ?? 50_000
  const low = Math.max(0, Math.floor((min - step * 0.3) / step))
  const high = Math.ceil((max + step * 0.3) / step)
  return Array.from({ length: high - low + 1 }, (_, i) => (low + i) * step)
}

export interface DateTick {
  x: number
  text: string
}

/** Room for one label on the x axis, with a gap. */
const TICK_ROOM = 52

/** Labels for the x axis from `from` (at x = left) to `to` (at x = right). Skips months when there are too many to fit. */
export function dateTicks(from: DateKey, to: DateKey, left: number, right: number): DateTick[] {
  const days = daysBetween(from, to)
  if (days < 35) return [{ x: left, text: dayMonth(from) }, ...(days ? [{ x: right - TICK_ROOM + 8, text: dayMonth(to) }] : [])]

  const pxPerDay = (right - left) / days
  const every = [1, 2, 3, 6, 12, 24, 60].find((n) => n * 30 * pxPerDay >= TICK_ROOM) ?? 120
  const start = new Date(toTime(from))
  const first = start.getUTCFullYear() * 12 + start.getUTCMonth()
  const ticks: DateTick[] = []
  for (let month = first; ; month++) {
    const key = new Date(Date.UTC(Math.floor(month / 12), month % 12, 1)).toISOString().slice(0, 10)
    const x = left + daysBetween(from, key) * pxPerDay
    if (x > right - TICK_ROOM + 20) return dropCrowdedFirst(ticks)
    if (month !== first && month % every) continue
    // Over more than a year, January shows the year instead.
    const text = days > 366 && month % 12 === 0 ? key.slice(0, 4) : dayMonth(key).split(' ')[1]!
    ticks.push({ x: Math.max(left, x), text })
  }
}
/** The month the graph starts in is labeled too, unless the next label is too close. */
const dropCrowdedFirst = (ticks: DateTick[]) => (ticks[1] && ticks[1].x - ticks[0]!.x < TICK_ROOM ? ticks.slice(1) : ticks)

export interface Point {
  x: number
  y: number
}
export interface PlacedLabel extends Point {
  /** Far enough from its point to need a thin line to it. */
  far: boolean
}

const LABEL_HEIGHT = 18

/**
 * Finds a free spot near each point for a text of the given width, away from the other texts and from the lines.
 * The result is the right end of the text and its baseline.
 */
export function placeLabels(labels: (Point & { width: number })[], lines: Point[][], area: { left: number; right: number; top: number; bottom: number }): PlacedLabel[] {
  const dots = lines.flatMap(alongLine)
  const taken: (Point & { width: number })[] = []
  return labels.map((label) => {
    let best = { x: label.x, y: label.y, far: false }
    let bestCost = Infinity
    for (const dy of [-12, 24, -30, 42, -48, 60, -66, 78, -84, 96]) {
      for (const dx of [-8, 0, label.width / 2, label.width + 8]) {
        const x = Math.max(area.left + label.width, Math.min(area.right, label.x + dx))
        const y = label.y + dy
        if (y - 15 < area.top || y + 4 > area.bottom) continue
        const overlaps = taken.filter((t) => Math.abs(t.y - y) < LABEL_HEIGHT && x > t.x - t.width - 6 && x - label.width < t.x + 6).length
        const crossed = dots.filter((d) => d.x > x - label.width - 2 && d.x < x + 2 && d.y > y - 15 && d.y < y + 5).length
        const cost = overlaps * 10_000 + crossed * 10 + Math.abs(dy) + Math.abs(dx) / 10
        if (cost < bestCost) {
          bestCost = cost
          best = { x, y, far: Math.abs(dy) > 24 }
        }
      }
    }
    taken.push({ ...best, width: label.width })
    return best
  })
}

/** Points every few pixels along a line. */
function alongLine(line: Point[]): Point[] {
  return line.flatMap((p, i) => {
    const q = line[i + 1]
    if (!q) return [p]
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 5))
    return Array.from({ length: n }, (_, k) => ({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }))
  })
}
