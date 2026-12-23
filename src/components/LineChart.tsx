import type { DateKey } from '../types'

export interface ChartPoint {
  date: DateKey
  value: number
}
export interface ChartSeries {
  name: string
  points: ChartPoint[]
  /** accent: the user. muted: someone else. */
  tone?: 'accent' | 'muted'
  /** Dotted line for the future. */
  planned?: boolean
}

/** Weights over time in kg, with a reading for each day by mouse, touch or arrow keys. */
export function LineChart(_props: {
  series: ChartSeries[]
  /** Text for screen readers. */
  label: string
  /** Draws the border between done and planned here. */
  today?: DateKey
  height?: number
}) {
  return <p className="muted">Chart</p>
}
