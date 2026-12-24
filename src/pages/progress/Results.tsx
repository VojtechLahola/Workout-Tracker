import { useState } from 'react'
import { Link } from 'react-router'
import { LineChart, type ChartPoint } from '../../components/LineChart'
import { useApp } from '../../data/app'
import { dayMonth, shortDate } from '../../lib/dates'
import { kg, plural, setsLabel, weightLabel } from '../../lib/format'
import type { WeightPoint } from '../../lib/progression'
import { comingLifts, dayLabel, gainOf, lastDays, rangesFor, sinceText } from './lifts'
import { amount, exerciseDays, setLines, type ExerciseDay } from './setLists'
import styles from './Results.module.css'

/** Days in the list that are always open. */
const RECENT = 5

/** What was lifted and where the plan leads: a graph, and below it every workout with its sets. */
export function Results({ id, showPlan }: { id: string; showPlan: boolean }) {
  const { catalog, plan, logs, today } = useApp()
  const exercise = catalog.get(id)
  const history = plan.history(id)
  const days = exerciseDays(logs, id, today, exercise?.unit)
  const coming = (showPlan ? comingLifts(plan, id) : []).map(({ day, item }) => ({ date: day.date, weight: item.weight, item }))
  const bodyWeight = days.length + coming.length > 0 && [...days, ...coming].every((p) => p.weight === 0)

  return (
    <>
      <section className="card">
        {bodyWeight ? <BestSets id={id} days={days} /> : <Weights id={id} history={history} coming={coming} days={days} />}
        {coming.length > 0 && exercise && (
          <p className={`muted ${styles.rule}`}>
            {bodyWeight
              ? 'The plan stays at body weight until you do this exercise with extra weight.'
              : `The plan assumes you ${exercise.unit === 'seconds' ? 'hold every set for the full time' : 'finish every rep'}. If you miss some, the weight stays the same and the count to three starts again. After three workouts in a row with misses it goes down by about a tenth.`}
          </p>
        )}
        {coming.length > 0 && (
          <details className={styles.list}>
            <summary>{bodyWeight ? 'See every planned day as a list' : 'See every planned weight as a list'}</summary>
            <table className={styles.table}>
              <thead><tr><th scope="col">Day</th><th scope="col">{bodyWeight ? 'Sets' : 'Weight'}</th></tr></thead>
              <tbody>
                {coming.map(({ date, weight, item }) => (
                  <tr key={date}><td>{dayLabel(date, today)}</td><td>{bodyWeight ? setsLabel(item.sets, item.reps, exercise?.unit) : weightLabel(weight)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </section>
      {days.length > 0 && <EveryWorkout id={id} days={days} />}
    </>
  )
}

/** Each day with its sets. The day opens that workout, where a mistake can be corrected. */
function EveryWorkout({ id, days }: { id: string; days: ExerciseDay[] }) {
  const { catalog, today } = useApp()
  const unit = catalog.get(id)?.unit
  const list = (some: ExerciseDay[]) => (
    <ul className={styles.days}>
      {some.map(({ date, entry }) => {
        const missed = entry.sets.filter((s) => !s.done).length
        return (
          <li key={date}>
            <Link className="link" to={`/workout/${date}`}>{dayLabel(date, today)}</Link>
            <span className="num">
              {setLines(entry, unit).map((line, i) => <span key={i}>{line}</span>)}
              {missed > 0 && <span className="muted">{plural(missed, 'set')} not done</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
  const newestFirst = days.toReversed()
  const earlier = newestFirst.slice(RECENT)
  return (
    <section className="card">
      <h2>What you did</h2>
      <p className={`muted ${styles.text}`}>Open a day to correct it.</p>
      {list(newestFirst.slice(0, RECENT))}
      {earlier.length > 0 && (
        <details className={styles.list}>
          <summary>See {plural(earlier.length, 'earlier workout')}</summary>
          {list(earlier)}
        </details>
      )}
    </section>
  )
}

type Metric = 'weight' | 'oneRepMax' | 'total'

const METRICS: { key: Metric; name: string; about?: string }[] = [
  { key: 'weight', name: 'Weight' },
  { key: 'oneRepMax', name: 'One-rep max', about: 'The most you could probably lift once. It is a guess from your best set of up to 12 reps, not something to try on your own.' },
  { key: 'total', name: 'Total kg', about: 'The weight times the reps, added up over all sets of a workout.' },
]

function Weights({ id, history, coming, days }: { id: string; history: WeightPoint[]; coming: WeightPoint[]; days: ExerciseDay[] }) {
  const { catalog, today } = useApp()
  const name = catalog.get(id)?.name ?? 'Unknown exercise'
  const [range, setRange] = useState<number>(Infinity)
  const [chosen, setChosen] = useState<Metric>('weight')
  const first = history[0]
  const now = history.at(-1)
  const goal = coming.at(-1)
  const start = now ?? coming[0]

  if (!start) {
    return (
      <>
        <h2>{days.length ? 'Started today' : 'No lifts yet'}</h2>
        <p className="muted">Finish this exercise in a workout and your graph starts here.</p>
      </>
    )
  }

  const text: string[] = []
  if (!first || !now) text.push(`Your first weight is ${weightLabel(start.weight).toLowerCase()}.`)
  else if (history.length === 1) text.push(`You lifted it once, on ${dayMonth(now.date)}.`)
  else {
    const gain = gainOf(history)?.kg
    const [since, when] = sinceText(first.date, today)
    text.push(gain ? `${gain > 0 ? 'Up' : 'Down'} ${kg(Math.abs(gain))} kg since ${since}.` : `The same weight as ${when} ${since}.`)
  }
  if (goal && goal.date !== start.date) {
    text.push(goal.weight === start.weight ? `The plan stays at ${weightLabel(goal.weight).toLowerCase()} until ${dayMonth(goal.date)}.` : `The plan takes you to ${kg(goal.weight)} kg by ${dayMonth(goal.date)}.`)
  }

  // A workout that is still going on would look like a drop, so it waits until the exercise is done.
  const finished = days.filter((d) => history.some((p) => p.date === d.date))
  const pointsOf = (key: Metric): ChartPoint[] =>
    key === 'weight' ? history.map((p) => ({ date: p.date, value: p.weight }))
      : finished.flatMap((d) => (d[key] ? [{ date: d.date, value: Math.round(d[key] * 10) / 10 }] : []))
  // One point alone is no graph.
  const metrics = METRICS.filter((m) => pointsOf(m.key).length > (m.key === 'weight' ? 0 : 1))
  const metric = metrics.find((m) => m.key === chosen) ?? METRICS[0]!
  const points = pointsOf(metric.key)
  const isWeight = metric.key === 'weight'
  const planned = isWeight ? coming.map((p) => ({ date: p.date, value: p.weight })) : []

  const title = now ? `${weightLabel(now.weight)} so far` : 'No lifts yet'
  const latest = points.at(-1)
  const label = isWeight || !latest ? `${name}: ${title}. ${text.join(' ')}` : `${name}, ${metric.name.toLowerCase()}: ${kg(points[0]!.value)} kg at first, ${kg(latest.value)} kg now.`
  const ranges = rangesFor(points, today)
  return (
    <>
      <h2>{title}</h2>
      <p className="muted">{text.join(' ')}</p>
      {now && <Facts rows={[['Best weight', weightLabel(Math.max(...history.map((p) => p.weight)))], ['Times done', String(history.length)], ['Last done', shortDate(now.date)]]} />}
      {metrics.length > 1 && (
        <div className={`row wrap ${styles.metrics}`} role="group" aria-label="What the graph shows">
          {metrics.map((m) => <button key={m.key} className="chip" aria-pressed={m === metric} onClick={() => setChosen(m.key)}>{m.name}</button>)}
        </div>
      )}
      {metric.about && <p className={`muted ${styles.about}`}>{metric.about}</p>}
      {ranges.length > 0 && (
        <div className={`row wrap ${styles.ranges}`} role="group" aria-label="Time shown in the graph">
          {ranges.map((r) => <button key={r.name} className={styles.range} aria-pressed={range === r.days} onClick={() => setRange(r.days)}>{r.name}</button>)}
        </div>
      )}
      {points.length + planned.length > 1 && (
        <div className={styles.chart}>
          <LineChart
            today={today} label={label}
            series={[{ name: 'Done', points: lastDays(points, range, today) }, { name: 'Planned', points: planned, planned: true }]}
          />
        </div>
      )}
    </>
  )
}

/** Body weight exercises have no weight to draw, so the graph shows the best set of each day. */
function BestSets({ id, days }: { id: string; days: ExerciseDay[] }) {
  const { catalog, today } = useApp()
  const unit = catalog.get(id)?.unit
  const [range, setRange] = useState<number>(Infinity)
  const first = days[0]
  if (!first) {
    return (
      <>
        <h2>Not done yet</h2>
        <p className="muted">You do this exercise with body weight, so your best set of each day will appear here.</p>
      </>
    )
  }
  const best = Math.max(...days.map((d) => d.best))
  const [since, when] = sinceText(first.date, today)
  const ranges = rangesFor(days, today)
  return (
    <>
      <h2>{amount(best, unit)} in your best set</h2>
      <p className="muted">
        {days.length === 1 ? `You did it once, on ${dayMonth(first.date)}.`
          : best > first.best ? `That is ${amount(best - first.best, unit)} more than when you started ${when} ${since}.`
          : `The same as when you started ${when} ${since}.`}
      </p>
      <Facts rows={[['Best set', amount(best, unit)], ['Times done', String(days.length)], ['Last done', shortDate(days.at(-1)!.date)]]} />
      {ranges.length > 0 && (
        <div className={`row wrap ${styles.ranges}`} role="group" aria-label="Time shown in the graph">
          {ranges.map((r) => <button key={r.name} className={styles.range} aria-pressed={range === r.days} onClick={() => setRange(r.days)}>{r.name}</button>)}
        </div>
      )}
      {days.length > 1 && (
        <div className={styles.chart}>
          <LineChart
            unit={unit === 'seconds' ? 'sec' : 'reps'} label={`Best set of each day: ${amount(first.best, unit)} at first, ${amount(days.at(-1)!.best, unit)} now.`}
            series={[{ name: 'Best set', points: lastDays(days, range, today).map((d) => ({ date: d.date, value: d.best })) }]}
          />
        </div>
      )}
    </>
  )
}

function Facts({ rows }: { rows: [string, string][] }) {
  return <dl className={styles.facts}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd className="num">{value}</dd></div>)}</dl>
}
