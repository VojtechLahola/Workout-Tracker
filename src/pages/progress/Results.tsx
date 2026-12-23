import { useState } from 'react'
import { LineChart } from '../../components/LineChart'
import { useApp } from '../../data/app'
import { dayMonth, shortDate } from '../../lib/dates'
import { kg, setsLabel, weightLabel } from '../../lib/format'
import { isDone, type WeightPoint } from '../../lib/progression'
import type { DateKey } from '../../types'
import { comingLifts, gainOf, lastDays, rangesFor, sinceText } from './lifts'
import styles from './Results.module.css'

/** Rows of the body weight table that are always open. */
const RECENT = 8

/** What was lifted and where the plan leads: a graph, or a table for body weight. */
export function Results({ id }: { id: string }) {
  const { catalog, plan } = useApp()
  const exercise = catalog.get(id)
  const history = plan.history(id)
  const coming = comingLifts(plan, id).map(({ day, item }) => ({ date: day.date, weight: item.weight, item }))
  const bodyWeight = history.length + coming.length > 0 && [...history, ...coming].every((p) => p.weight === 0)

  return (
    <section className="card">
      {bodyWeight ? <BestSets id={id} /> : <Weights id={id} history={history} coming={coming} />}
      {coming.length > 0 && exercise && (
        <p className={`muted ${styles.rule}`}>
          {bodyWeight
            ? 'The plan stays at body weight until you do this exercise with extra weight.'
            : 'The plan assumes you finish every rep. If you miss some, the weight stays the same and the count to three starts again.'}
        </p>
      )}
      {!bodyWeight && history.length > 0 && (
        <details className={styles.list}>
          <summary>See every weight you lifted as a list</summary>
          <Table head={['Day', 'Weight']} rows={history.toReversed().map((p) => [p.date, weightLabel(p.weight)])} />
        </details>
      )}
      {coming.length > 0 && (
        <details className={styles.list}>
          <summary>{bodyWeight ? 'See every planned day as a list' : 'See every planned weight as a list'}</summary>
          <Table
            head={['Day', bodyWeight ? 'Sets' : 'Weight']}
            rows={coming.map(({ date, weight, item }) => [date, bodyWeight ? setsLabel(item.sets, item.reps, exercise?.unit) : weightLabel(weight)])}
          />
        </details>
      )}
    </section>
  )
}

function Weights({ id, history, coming }: { id: string; history: WeightPoint[]; coming: WeightPoint[] }) {
  const { catalog, today } = useApp()
  const name = catalog.get(id)?.name ?? 'Unknown exercise'
  const [days, setDays] = useState<number>(Infinity)
  const first = history[0]
  const now = history.at(-1)
  const goal = coming.at(-1)
  const start = now ?? coming[0]

  if (!start) {
    return (
      <>
        <h2>No lifts yet</h2>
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

  const points = (list: WeightPoint[]) => list.map((p) => ({ date: p.date, value: p.weight }))
  const title = now ? `${weightLabel(now.weight)} so far` : 'No lifts yet'
  const ranges = rangesFor(history, today)
  return (
    <>
      <h2>{title}</h2>
      <p className="muted">{text.join(' ')}</p>
      {now && <Facts rows={[['Best weight', weightLabel(Math.max(...history.map((p) => p.weight)))], ['Times done', String(history.length)], ['Last done', shortDate(now.date)]]} />}
      {ranges.length > 0 && (
        <div className={`row wrap ${styles.ranges}`} role="group" aria-label="Time shown in the graph">
          {ranges.map((r) => <button key={r.name} className="chip" aria-pressed={days === r.days} onClick={() => setDays(r.days)}>{r.name}</button>)}
        </div>
      )}
      {/* One point alone is no graph. */}
      {history.length + coming.length > 1 && (
        <div className={styles.chart}>
          <LineChart
            today={today}
            label={`${name}: ${title}. ${text.join(' ')}`}
            series={[{ name: 'Done', points: points(lastDays(history, days, today)) }, { name: 'Planned', points: points(coming), planned: true }]}
          />
        </div>
      )}
    </>
  )
}

/** Body weight exercises have no weight to draw, so this shows the best set of each day. */
function BestSets({ id }: { id: string }) {
  const { catalog, logs, today } = useApp()
  const exercise = catalog.get(id)
  const amount = (n: number) => `${n} ${exercise?.unit === 'seconds' ? 'second' : 'rep'}${n === 1 ? '' : 's'}`

  const results = logs.flatMap((l) => {
    const entry = l.entries[id]
    return isDone(entry) ? [{ date: l.date, best: Math.max(...entry.sets.map((s) => s.reps)) }] : []
  })
  const first = results[0]
  if (!first) {
    return (
      <>
        <h2>Not done yet</h2>
        <p className="muted">You do this exercise with body weight, so there is no weight graph. Your best set of each day will appear here.</p>
      </>
    )
  }
  const best = Math.max(...results.map((r) => r.best))
  const [since, when] = sinceText(first.date, today)
  const rows = results.toReversed().map((r): [DateKey, string] => [r.date, amount(r.best)])
  return (
    <>
      <h2>{amount(best)} in your best set</h2>
      <p className="muted">
        {results.length === 1 ? `You did it once, on ${dayMonth(first.date)}.`
          : best > first.best ? `That is ${amount(best - first.best)} more than when you started ${when} ${since}.`
          : `The same as when you started ${when} ${since}.`}
        {' '}You do this exercise with body weight, so there is no weight graph.
      </p>
      <Facts rows={[['Best set', amount(best)], ['Times done', String(results.length)], ['Last done', shortDate(results.at(-1)!.date)]]} />
      <div className={styles.best}><Table head={['Day', 'Best set']} rows={rows.slice(0, RECENT)} /></div>
      {rows.length > RECENT && (
        <details className={styles.list}>
          <summary>See earlier days</summary>
          <Table head={['Day', 'Best set']} rows={rows.slice(RECENT)} />
        </details>
      )}
    </>
  )
}

function Facts({ rows }: { rows: [string, string][] }) {
  return <dl className={styles.facts}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd className="num">{value}</dd></div>)}</dl>
}

function Table({ head, rows }: { head: [string, string]; rows: [DateKey, string][] }) {
  const { today } = useApp()
  // Days of an earlier year name it.
  const label = (date: DateKey) => shortDate(date) + (date.slice(0, 4) < today.slice(0, 4) ? ` ${date.slice(0, 4)}` : '')
  return (
    <table className={styles.table}>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map(([date, value]) => <tr key={date}><td>{label(date)}</td><td>{value}</td></tr>)}</tbody>
    </table>
  )
}
