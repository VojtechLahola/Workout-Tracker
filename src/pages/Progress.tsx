import { Link, useNavigate, useParams } from 'react-router'
import { LineChart } from '../components/LineChart'
import { useApp } from '../data/app'
import { dayMonth, daysBetween, monthName, shortDate } from '../lib/dates'
import { kg, setsLabel, weightLabel } from '../lib/format'
import { isDone, type WeightPoint } from '../lib/progression'
import type { DateKey, Exercise } from '../types'
import styles from './Progress.module.css'

/** Rows of the body weight table that are always open. */
const RECENT = 8

export default function Progress() {
  const { exerciseId } = useParams()
  const navigate = useNavigate()
  const { catalog, plan, workouts, logs } = useApp()

  // Most relevant first: what comes next in the plan, then other workouts, then older lifts.
  const coming = [...plan.days.values()].filter((d) => !d.past).flatMap((d) => d.exercises.filter((e) => !e.done))
  const ids = new Set([
    ...coming.map((e) => e.exerciseId),
    ...workouts.flatMap((w) => w.items.map((i) => i.exerciseId)),
    ...logs.toReversed().flatMap((l) => l.items.map((i) => i.exerciseId).filter((id) => isDone(l.entries[id]))),
  ])
  if (!ids.size) return <NothingYet />

  const known = exerciseId && (ids.has(exerciseId) || catalog.has(exerciseId))
  const id = known ? exerciseId : [...ids][0]!
  ids.add(id)

  return (
    <>
      <section className="row wrap">
        <h1 className={styles.heading}>Progress</h1>
        <select aria-label="Exercise" value={id} onChange={(e) => navigate(`/progress/${e.target.value}`)}>
          {[...ids].map((i) => <option key={i} value={i}>{nameOf(catalog.get(i))}</option>)}
        </select>
      </section>
      <NextLifts id={id} />
      <Results key={id} id={id} />
    </>
  )
}

const nameOf = (exercise: Exercise | undefined) => exercise?.name ?? 'Unknown exercise'

function NothingYet() {
  return (
    <>
      <h1>Progress</h1>
      <section className="card stack">
        <h2>Your weights will appear here</h2>
        <p className="muted">Build a workout and choose its days. You will see what to lift on each day, and a graph of what you have lifted.</p>
        <div><Link className="primary" to="/build">Build a workout</Link></div>
      </section>
    </>
  )
}

/** The coming days of one exercise, with its sets and reps. */
function useComing(id: string) {
  const { plan } = useApp()
  return plan.upcoming(id).map((lift) => ({ ...lift, item: plan.days.get(lift.date)!.exercises.find((e) => e.exerciseId === id)! }))
}

function NextLifts({ id }: { id: string }) {
  const { catalog, plan, today, workouts } = useApp()
  const next = useComing(id).slice(0, 6)
  const isNew = !plan.history(id).length
  const unit = catalog.get(id)?.unit === 'seconds' ? 'sec' : 'reps'
  const workout = workouts.find((w) => w.items.some((i) => i.exerciseId === id))

  return (
    <section>
      <h2 className={styles.title}>What to lift next</h2>
      {next.length > 0 ? (
        <ul className={styles.next}>
          {next.map(({ date, weight, increase, item }, i) => (
            <li key={date}>
              <Link to={`/lift/${date}/${id}`}>
                <span>{date === today ? 'Today' : shortDate(date)}</span>
                <b>{weight ? `${kg(weight)} kg` : `${item.reps} ${unit}`}</b>
                {increase ? <span className="accent">Up {kg(increase)} kg</span> : <span>{!weight ? 'Body weight' : isNew && i === 0 ? 'First time' : 'Same'}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : workout ? (
        <>
          <p className="muted">{workout.name} has this exercise, but no days yet. Choose its days to get weights.</p>
          <Link className="link" to="/schedule">Plan your week</Link>
        </>
      ) : (
        <>
          <p className="muted">This exercise is not in any planned workout. Add it to one and choose its days to get weights.</p>
          <Link className="link" to="/workouts">Go to workouts</Link>
        </>
      )}
    </section>
  )
}

function Results({ id }: { id: string }) {
  const { catalog, plan } = useApp()
  const exercise = catalog.get(id)
  const history = plan.history(id)
  const coming = useComing(id)
  const bodyWeight = history.length + coming.length > 0 && [...history, ...coming].every((p) => p.weight === 0)

  return (
    <section className="card">
      {bodyWeight ? <BestSets id={id} /> : <Weights id={id} history={history} coming={coming} />}
      {coming.length > 0 && exercise && (
        <p className={`muted ${styles.rule}`}>
          {bodyWeight
            ? 'The plan stays at body weight until you do this exercise with extra weight.'
            : 'Finish every rep in three workouts in a row and the weight goes up. If you miss some, it stays the same and the count starts again.'}
        </p>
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
  const name = nameOf(catalog.get(id))
  const first = history[0]
  const now = history.at(-1)
  const goal = coming.at(-1)
  const start = now ?? coming[0]

  if (!start) {
    return (
      <>
        <h2>{name}: no lifts yet</h2>
        <p className="muted">Finish this exercise in a workout and your graph starts here.</p>
      </>
    )
  }

  const text: string[] = []
  if (!first || !now) text.push(`Your first weight is ${weightLabel(start.weight).toLowerCase()}.`)
  else if (history.length === 1) text.push(`You lifted it once, on ${dayMonth(now.date)}.`)
  else {
    const change = now.weight - first.weight
    const [since, when] = sinceText(first.date, today)
    text.push(change ? `${change > 0 ? 'Up' : 'Down'} ${kg(Math.abs(change))} kg since ${since}.` : `The same weight as ${when} ${since}.`)
    const best = Math.max(...history.map((p) => p.weight))
    if (best > now.weight) text.push(`Your best is ${kg(best)} kg.`)
  }
  if (goal && goal.date !== start.date) {
    text.push(goal.weight === start.weight ? `The plan stays at ${weightLabel(goal.weight).toLowerCase()} until ${dayMonth(goal.date)}.` : `The plan takes you to ${kg(goal.weight)} kg by ${dayMonth(goal.date)}.`)
  }

  const points = (list: WeightPoint[]) => list.map((p) => ({ date: p.date, value: p.weight }))
  const title = now ? `${name}: ${kg(now.weight)} kg so far` : `${name}: no lifts yet`
  return (
    <>
      <h2>{title}</h2>
      <p className="muted">{text.join(' ')}</p>
      <div className={styles.chart}>
        <LineChart
          today={today}
          label={`${title}. ${text.join(' ')}`}
          series={[{ name: 'Done', points: points(history) }, { name: 'Planned', points: points(coming), planned: true }]}
        />
      </div>
    </>
  )
}

/** "October" with "in", or a day with "on" when it was this month. The year is added when it is not clear. */
function sinceText(date: DateKey, today: DateKey): [string, 'in' | 'on'] {
  if (date.slice(0, 7) === today.slice(0, 7)) return [dayMonth(date), 'on']
  return [monthName(date, daysBetween(date, today) > 300), 'in']
}

/** Body weight exercises have no weight to draw, so this shows the best set of each day. */
function BestSets({ id }: { id: string }) {
  const { catalog, logs, today } = useApp()
  const exercise = catalog.get(id)
  const name = nameOf(exercise)
  const amount = (n: number) => `${n} ${exercise?.unit === 'seconds' ? 'second' : 'rep'}${n === 1 ? '' : 's'}`

  const results = logs.flatMap((l) => {
    const entry = l.entries[id]
    return isDone(entry) ? [{ date: l.date, best: Math.max(...entry.sets.map((s) => s.reps)) }] : []
  })
  const first = results[0]
  if (!first) {
    return (
      <>
        <h2>{name}: not done yet</h2>
        <p className="muted">You do this exercise with body weight, so there is no weight graph. Your best set of each day will appear here.</p>
      </>
    )
  }
  const best = Math.max(...results.map((r) => r.best))
  const [since, when] = sinceText(first.date, today)
  const rows = results.toReversed().map((r): [DateKey, string] => [r.date, amount(r.best)])
  return (
    <>
      <h2>{name}: {amount(best)} in your best set</h2>
      <p className="muted">
        {results.length === 1 ? `You did it once, on ${dayMonth(first.date)}.`
          : best > first.best ? `That is ${amount(best - first.best)} more than when you started ${when} ${since}.`
          : `The same as when you started ${when} ${since}.`}
        {' '}You do this exercise with body weight, so there is no weight graph.
      </p>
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

function Table({ head, rows }: { head: [string, string]; rows: [DateKey, string][] }) {
  return (
    <table className={styles.table}>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map(([date, value]) => <tr key={date}><td>{shortDate(date)}</td><td>{value}</td></tr>)}</tbody>
    </table>
  )
}
