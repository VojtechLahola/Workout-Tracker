import { useState } from 'react'
import { LineChart, type ChartSeries } from '../../components/LineChart'
import { useApp } from '../../data/app'
import { kg } from '../../lib/format'
import { ALL, MEASURES, changeText, dayText, isFrequent, lastDays, monthAgo, pointsOf, rangesFor, weekAverage, type MeasureKey } from './measures'
import styles from './Body.module.css'

/** With more days than this, the graph shows only their average. */
const CROWDED = 100

/** The latest value of one measure, how it changed, and its graph. Up or down is never called good or bad. */
export function Trend() {
  const { measurements, today } = useApp()
  const [key, setKey] = useState<MeasureKey>('weight')
  const [range, setRange] = useState(ALL.days)
  const withData = MEASURES.filter((m) => measurements.some((day) => day[m.key] !== undefined))
  const measure = withData.find((m) => m.key === key) ?? withData[0]

  if (!measure) {
    return (
      <section className="card">
        <h2>Your graph starts here</h2>
        <p className={`muted ${styles.text}`}>Save your body weight today. From the second day on, you see how it changes over time. Once a week is enough.</p>
      </section>
    )
  }

  const { name, unit } = measure
  const points = pointsOf(measurements, measure.key)
  const first = points[0]!
  const last = points.at(-1)!
  const month = monthAgo(points, today)
  const changes = [
    { label: 'Since the start', from: first },
    ...(month && month !== first && month !== last ? [{ label: 'Last 30 days', from: month }] : []),
  ]

  const ranges = rangesFor(points, today)
  const days = ranges.some((r) => r.days === range) ? range : ALL.days
  const shown = lastDays(points, days, today)
  const average = isFrequent(shown)
  // Single days of a long time run together into one thick band.
  const crowded = average && shown.length > CROWDED
  const series: ChartSeries[] = average
    ? [
        ...(crowded ? [] : [{ name: 'Each day', points: shown, tone: 'muted' as const }]),
        // Also counts the days before the shown range.
        { name: '7 day average', points: lastDays(weekAverage(points), days, today) },
      ]
    : [{ name, points: shown }]

  return (
    <section className="card">
      {withData.length > 1 && (
        <div className={`row wrap ${styles.choices}`} role="group" aria-label="What to show">
          {withData.map((m) => <button key={m.key} className="chip" aria-pressed={m === measure} onClick={() => setKey(m.key)}>{m.name}</button>)}
        </div>
      )}
      <h2 className={styles.name}>{name}, {last.date === today ? 'today' : dayText(last.date, today, true)}</h2>
      <p className={`num ${styles.value}`}>{kg(last.value)} <small>{unit}</small></p>
      {points.length > 1 ? (
        <>
          <dl className={styles.changes}>
            {changes.map(({ label, from }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="num">{changeText(from.value, last.value, unit)}</dd>
                <dd className="muted">from {kg(from.value)} on {dayText(from.date, today)}</dd>
              </div>
            ))}
          </dl>
          {ranges.length > 0 && (
            <div className={`row wrap ${styles.ranges}`} role="group" aria-label="Time shown in the graph">
              {ranges.map((r) => <button key={r.name} className={styles.range} aria-pressed={days === r.days} onClick={() => setRange(r.days)}>{r.name}</button>)}
            </div>
          )}
          <div className={styles.chart}>
            <LineChart unit={unit} series={series} label={`${name} from ${kg(shown[0]!.value)} to ${kg(last.value)} ${unit}.`} />
          </div>
          {average && <p className={`muted ${styles.text}`}>The {crowded ? '' : 'thick '}line is your average over 7 days, because single days go up and down with food and water.</p>}
        </>
      ) : <p className={`muted ${styles.text}`}>Your graph starts when you save a second day.</p>}
    </section>
  )
}
