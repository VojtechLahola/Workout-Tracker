import { Link, Navigate, useParams } from 'react-router'
import { Back } from '../../components/Back'
import { LineChart } from '../../components/LineChart'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { dayMonth, daysBetween, longDate, monthName, shortDate } from '../../lib/dates'
import { kg, setsLabel, weightLabel } from '../../lib/format'
import { isDone, type WeightPoint } from '../../lib/progression'
import type { DateKey, Exercise, Workout } from '../../types'
import { comingLifts, otherExercises, type ComingLift } from './lifts'
import styles from './Progress.module.css'

/** Rows of the body weight table that are always open. */
const RECENT = 8

const nameOf = (exercise: Exercise | undefined) => exercise?.name ?? 'Unknown exercise'

/** Last step: one exercise, with the next lift first, then the coming days and the graph. */
export default function ProgressExercise() {
  const { workoutId, exerciseId: id = '' } = useParams()
  const { catalog, plan, workouts, logs, workout: find } = useApp()
  const opened = workoutId ? find(workoutId) : undefined
  // Links from other pages name no workout, so the way back is a workout that has this exercise.
  const home = opened ?? workouts.find((w) => w.items.some((i) => i.exerciseId === id))
  const isOther = !home && otherExercises(workouts, logs).includes(id)
  if (!catalog.has(id) && !home && !isOther) return <Navigate to="/progress" replace />

  const coming = comingLifts(plan, id)
  const next = (opened && comingLifts(plan, id, opened.id)[0]) ?? coming[0]
  return (
    <>
      <section className="head">
        <Back to={home ? `/progress/workout/${home.id}` : isOther ? '/progress/other' : '/progress'}>
          {home ? home.name : isOther ? 'Other exercises' : 'All workouts'}
        </Back>
        <h1>{nameOf(catalog.get(id))}</h1>
      </section>
      <NextLift id={id} lift={next} home={home} />
      {coming.length > 1 && <ComingDays id={id} coming={coming.slice(0, 6)} />}
      <Results key={id} id={id} />
    </>
  )
}

function change(lift: ComingLift, first: boolean) {
  const { weight, increase } = lift.item
  if (increase) return <span className="accent">Up {kg(increase)} kg</span>
  return <span>{!weight ? 'Body weight' : first ? 'First time' : 'Same'}</span>
}

function NextLift({ id, lift, home }: { id: string; lift: ComingLift | undefined; home: Workout | undefined }) {
  const { catalog, today } = useApp()
  return (
    <section className={`card ${styles.hero}`}>
      <Picture id={id} />
      {lift ? (
        <div>
          <h2>{lift.day.date === today ? 'Today' : longDate(lift.day.date)}</h2>
          <p className="muted">{lift.day.name}</p>
          <p className={styles.weight}>{weightLabel(lift.item.weight)}</p>
          <p>
            {setsLabel(lift.item.sets, lift.item.reps, catalog.get(id)?.unit)}
            {lift.item.increase > 0 && <>, <span className="accent">up {kg(lift.item.increase)} kg</span></>}
          </p>
          <Link className={lift.day.date === today ? 'primary' : 'secondary'} to={`/lift/${lift.day.date}/${id}`}>{lift.day.date === today ? 'Start this exercise' : 'Open this day'}</Link>
        </div>
      ) : (
        <div>
          <h2>No day planned</h2>
          <p className="muted">{home ? `${home.name} has no days yet. Choose its days to see what to lift.` : 'This exercise is not in any of your workouts. Add it to one to see what to lift.'}</p>
          <Link className="secondary" to={home ? `/build/${home.id}` : '/workouts'}>{home ? 'Choose days' : 'Go to workouts'}</Link>
        </div>
      )}
    </section>
  )
}

function ComingDays({ id, coming }: { id: string; coming: ComingLift[] }) {
  const { catalog, plan, today } = useApp()
  const isNew = !plan.history(id).length
  const unit = catalog.get(id)?.unit === 'seconds' ? 'sec' : 'reps'
  const several = new Set(coming.map((l) => l.day.workoutId)).size > 1
  return (
    <section>
      <h2 className={styles.title}>Coming days</h2>
      <ul className={styles.next}>
        {coming.map((lift, i) => (
          <li key={lift.day.date}>
            <Link to={`/lift/${lift.day.date}/${id}`}>
              <span>{lift.day.date === today ? 'Today' : shortDate(lift.day.date)}</span>
              <b>{lift.item.weight ? `${kg(lift.item.weight)} kg` : `${lift.item.reps} ${unit}`}</b>
              {change(lift, isNew && i === 0)}
              {several && <span>{lift.day.name}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Results({ id }: { id: string }) {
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
        <h2>No lifts yet</h2>
        <p className="muted">Finish this exercise in a workout and your graph starts here.</p>
      </>
    )
  }

  const text: string[] = []
  if (!first || !now) text.push(`Your first weight is ${weightLabel(start.weight).toLowerCase()}.`)
  else if (history.length === 1) text.push(`You lifted it once, on ${dayMonth(now.date)}.`)
  else {
    const gain = now.weight - first.weight
    const [since, when] = sinceText(first.date, today)
    text.push(gain ? `${gain > 0 ? 'Up' : 'Down'} ${kg(Math.abs(gain))} kg since ${since}.` : `The same weight as ${when} ${since}.`)
    const best = Math.max(...history.map((p) => p.weight))
    if (best > now.weight) text.push(`Your best is ${kg(best)} kg.`)
  }
  if (goal && goal.date !== start.date) {
    text.push(goal.weight === start.weight ? `The plan stays at ${weightLabel(goal.weight).toLowerCase()} until ${dayMonth(goal.date)}.` : `The plan takes you to ${kg(goal.weight)} kg by ${dayMonth(goal.date)}.`)
  }

  const points = (list: WeightPoint[]) => list.map((p) => ({ date: p.date, value: p.weight }))
  const title = now ? `${kg(now.weight)} kg so far` : 'No lifts yet'
  return (
    <>
      <h2>{title}</h2>
      <p className="muted">{text.join(' ')}</p>
      <div className={styles.chart}>
        <LineChart
          today={today}
          label={`${name}: ${title}. ${text.join(' ')}`}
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
