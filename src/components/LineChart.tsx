import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { DateKey } from '../types'
import { daysBetween, shortDate } from '../lib/dates'
import { kg } from '../lib/format'
import { dateTicks, placeLabels, valueTicks } from './chart-scale'
import styles from './LineChart.module.css'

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

/** Room for the numbers beside the graph. Long ones get more. */
const LEFT = 42
const RIGHT = 18
const TOP = 30
const BOTTOM = 34

// The accent and muted colors look alike in some themes, so a muted line is also thinner and ends in a ring.
const colorOf = (s: ChartSeries) => (s.tone === 'muted' ? 'var(--muted)' : 'var(--accent)')
const shorten = (name: string) => (name.length > 14 ? `${name.slice(0, 13)}…` : name)

/** Weights or measurements over time, with a reading for each day by mouse, touch or arrow keys. */
export function LineChart({ series, label, today, height, unit }: {
  series: ChartSeries[]
  /** Text for screen readers. */
  label: string
  /** Draws the border between done and planned here. */
  today?: DateKey
  height?: number
  /** For values that are not a lifted weight: their unit, and days are not called done. */
  unit?: 'kg' | 'cm' | 'reps' | 'sec'
}) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<DateKey | null>(null)
  const u = unit ?? 'kg'
  const empty = series.every((s) => !s.points.length)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [empty])

  if (empty) return <p className="muted">No lifts to show yet.</p>

  const h = height ?? (width < 560 ? 260 : 320)
  const right = width - RIGHT
  const bottom = h - BOTTOM
  const shown = series.filter((s) => s.points.length)
  const done = shown.filter((s) => !s.planned)
  const planned = shown.filter((s) => s.planned)
  const several = done.length > 1

  const dates = [...new Set(shown.flatMap((s) => s.points.map((p) => p.date)))].sort()
  const first = dates[0]!
  const last = dates.at(-1)!
  const days = daysBetween(first, last)
  const ticks = valueTicks(shown.flatMap((s) => s.points.map((p) => p.value)), width < 560 ? 3 : 4)
  const low = ticks[0]!
  const high = ticks.at(-1)!
  const left = Math.max(LEFT, ...ticks.map((v) => kg(v).length * 8 + 8))
  // A single day stands in the middle.
  const x = (date: DateKey) => (days ? left + (daysBetween(first, date) / days) * (right - left) : (left + right) / 2)
  const y = (value: number) => TOP + ((high - value) / (high - low)) * (bottom - TOP)
  const at = (p: ChartPoint) => ({ x: x(p.date), y: y(p.value) })

  const lines = shown.map((s, i) => {
    const before = shown[i - 1]
    // The plan starts where the lifts end.
    return (s.planned && before && !before.planned ? [before.points.at(-1)!, ...s.points] : s.points).map(at)
  })
  // A dot for each lift, as long as the dots do not run together.
  const dots = shown.flatMap((s) => {
    if (s.planned || (x(s.points.at(-1)!.date) - x(s.points[0]!.date)) / s.points.length < 12) return []
    return s.points.slice(0, -1).map((p) => ({ ...at(p), color: colorOf(s) }))
  })
  const ends = shown.map((s) => {
    const point = s.points.at(-1)!
    const text = several ? `${shorten(s.name)} ${kg(point.value)} ${u}` : `${kg(point.value)} ${u}`
    return { ...at(point), text, width: text.length * 8 + (several ? 20 : 0), color: colorOf(s), hollow: s.tone === 'muted' }
  }).sort((a, b) => a.y - b.y)
  const labels = placeLabels(ends, lines, { left, right: width, top: planned.length ? 20 : 0, bottom })

  // The border between done and planned, with a word on each side.
  const lastDone = done.flatMap((s) => s.points.map((p) => p.date)).sort().at(-1)
  const border = today && planned.length && lastDone ? x([today, lastDone].sort().at(-1)!) : null
  const plannedText = Math.min((border ?? left) + 8, width - 56)
  const doneText = Math.min((border ?? 0) - 8, plannedText - 10)

  /** What to show for a day: the lifts of that day, and with several people the latest lift of each until then. */
  const read = (date: DateKey) => shown.flatMap((s) => {
    const point = s.points.findLast((p) => (several && !s.planned ? p.date <= date : p.date === date))
    return point || (several && !s.planned) ? [{ series: s, point }] : []
  })
  const doneWord = (s: ChartSeries) => (s.planned ? ', planned' : unit ? '' : ', done')
  const readText = (date: DateKey) => `${shortDate(date)}: ${read(date).map(({ series: s, point }) => {
    const value = point ? `${kg(point.value)} ${u}` : 'no lift yet'
    return several ? `${s.name} ${value}` : `${value}${doneWord(s)}`
  }).join(', ')}`

  // The data can change while a day is picked.
  const index = picked ? dates.indexOf(picked) : -1
  const current = index >= 0 ? index : dates.indexOf(lastDone ?? first)
  const hot = index >= 0 ? read(dates[index]!) : []
  const hotX = index >= 0 ? x(dates[index]!) : 0
  const hotYs = hot.flatMap((r) => (r.point ? [y(r.point.value)] : []))
  const tipFitsAbove = Math.min(...hotYs) > 60 + hot.length * 24

  const pickNearest = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    setPicked(dates.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)))
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setPicked(null)
    const to = {
      ArrowLeft: index < 0 ? current : index - 1,
      ArrowRight: index < 0 ? current : index + 1,
      Home: 0,
      End: dates.length - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setPicked(dates[Math.max(0, Math.min(dates.length - 1, to))]!)
  }

  // A slider, because screen readers then pass on the arrow keys and read out each day.
  return (
    <div className={styles.chart} ref={box} style={{ height: h }}>
      {width > 0 && (
        <svg
          width={width} height={h} tabIndex={0} role="slider"
          aria-label={`${label} Use the left and right arrow keys to read each day.`}
          aria-valuemin={0} aria-valuemax={dates.length - 1} aria-valuenow={current} aria-valuetext={readText(dates[current]!)}
          onPointerMove={pickNearest} onPointerDown={pickNearest} onKeyDown={onKeyDown}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)} onBlur={() => setPicked(null)}
        >
          {/* Also catches the pointer between the lines. */}
          <rect width={width} height={h} fill="transparent" />
          {ticks.map((v) => (
            <g key={v}>
              <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x="0" y={y(v) + 5}>{kg(v)}</text>
            </g>
          ))}
          <text x="0" y="16">{u}</text>
          {dateTicks(first, last, days ? left : x(first) - 20, right).map((t) => <text key={t.x} x={t.x} y={h - 6}>{t.text}</text>)}
          {border !== null && (
            <>
              <rect x={border} y={TOP} width={right - border} height={bottom - TOP} fill="var(--soft)" opacity=".45" />
              {doneText > 64 && <text x={doneText} y="16" textAnchor="end">Done</text>}
              <line x1={border} x2={border} y1={plannedText > border ? 4 : 22} y2={bottom} stroke="var(--muted)" />
            </>
          )}
          {planned.length > 0 && <text x={plannedText} y="16">Planned</text>}
          {shown.map((s, i) => (
            <path
              key={i} d={`M${lines[i]!.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} fill="none" stroke={colorOf(s)}
              strokeWidth={s.tone === 'muted' ? 1.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.planned ? '3 6' : undefined}
            />
          ))}
          {dots.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3.5" fill={p.color} />)}
          {ends.map((p, i) => labels[i]!.far && <line key={i} x1={p.x} y1={p.y} x2={Math.min(p.x, labels[i]!.x)} y2={labels[i]!.y + (labels[i]!.y < p.y ? 4 : -14)} stroke="var(--muted)" />)}
          {/* Rings first, so a dot at the same spot stays visible inside one. */}
          {ends.toSorted((a, b) => Number(b.hollow) - Number(a.hollow)).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.hollow ? 6 : 5} fill={p.hollow ? 'var(--card)' : p.color} stroke={p.hollow ? p.color : 'var(--card)'} strokeWidth="2" />)}
          {ends.map((p, i) => (
            <text key={i} className={styles.end} x={labels[i]!.x} y={labels[i]!.y} textAnchor="end">
              {several && <tspan style={{ fill: p.color }}>{p.hollow ? '○' : '●'} </tspan>}{p.text}
            </text>
          ))}
          {index >= 0 && (
            <>
              <line x1={hotX} x2={hotX} y1="24" y2={bottom} stroke="var(--muted)" />
              {hot.map(({ point }, i) => point && <circle key={i} cx={hotX} cy={y(point.value)} r="6" fill="var(--ink)" stroke="var(--card)" strokeWidth="2" />)}
            </>
          )}
        </svg>
      )}
      {index >= 0 && (
        // The shift grows with x, so the box never leaves the graph.
        <div
          className={styles.tip} aria-hidden="true"
          style={{ left: hotX, transform: `translateX(${(-hotX / width) * 100}%)`, ...(tipFitsAbove ? { bottom: h - Math.min(...hotYs) + 16 } : { top: Math.max(...hotYs) + 18 }) }}
        >
          {several ? (
            <>
              {shortDate(dates[index]!)}
              {hot.map(({ series: s, point }, i) => (
                <div key={i} className={styles.reading}>
                  <i style={{ background: colorOf(s), height: s.tone === 'muted' ? 1.5 : 3 }} />
                  {point ? <b>{kg(point.value)} {u}</b> : 'No lift yet'}
                  <span>{s.name}{point && point.date !== dates[index] && `, ${shortDate(point.date)}`}</span>
                </div>
              ))}
            </>
          ) : hot.map(({ series: s, point }, i) => (
            <div key={i}><b>{kg(point!.value)} {u}</b><br />{shortDate(point!.date)}{doneWord(s)}</div>
          ))}
        </div>
      )}
    </div>
  )
}
