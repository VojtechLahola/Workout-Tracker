import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { daysBetween, monthName } from '../../lib/dates'
import { kg, weightLabel } from '../../lib/format'
import { comingLifts, dayLabel } from './lifts'
import { forecastGoal, goalShare, parseWeight, weekdaysOf } from './goalForecast'
import { exerciseDays } from './setLists'
import styles from './GoalCard.module.css'

/** A weight to work towards, how far along it is, and when the plan gets there. */
export function GoalCard({ id }: { id: string }) {
  const { uid, backend, catalog, logs, settings, today } = useApp()
  const { run, busy, error } = useAction()
  const [text, setText] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const opener = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const open = text !== null
  // After the form closes, the keyboard goes on from the button that opened it.
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus()
    wasOpen.current = open
  }, [open])

  const exercise = catalog.get(id)
  const goal = settings.goals[id]
  const days = exerciseDays(logs, id, today, exercise?.unit)
  const best = Math.max(0, ...days.map((d) => d.weight))
  // Body weight alone has no weight to aim for.
  if (!goal && !exercise?.weighted && !best) return null

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const weight = parseWeight(text ?? '')
    if (!weight) return setProblem('Enter a weight between 0.01 and 999.99 kg.')
    if (weight <= best) return setProblem(`You have already lifted ${kg(best)} kg. Choose a heavier goal.`)
    setProblem('')
    if (await run(() => backend.updateSettings(uid, { goals: { ...settings.goals, [id]: weight } }))) setText(null)
  }
  const remove = () => run(async () => {
    const { [id]: _gone, ...goals } = settings.goals
    await backend.updateSettings(uid, { goals })
    setText(null)
  })
  const edit = (start: string) => { setProblem(''); setText(start) }

  const reached = goal ? days.find((d) => d.weight >= goal) : undefined
  return (
    <section className={`card ${styles.goal}`}>
      <h2>Weight goal</h2>
      {!open && !goal && (
        <>
          <p className="muted">Choose a weight to work towards, and see when your plan could get you there.</p>
          <button ref={opener} className="secondary" onClick={() => edit('')}>Set a goal</button>
        </>
      )}
      {!open && goal && (
        <>
          {reached
            ? <><p className={`num ${styles.weight}`}>{kg(goal)} kg</p><p>You reached this goal on {dayLabel(reached.date, today)}.</p></>
            : <Way id={id} goal={goal} first={days[0]?.weight} now={days.at(-1)?.weight} />}
          <button ref={opener} className="secondary" onClick={() => edit(reached ? '' : String(goal))}>{reached ? 'Set a new goal' : 'Change goal'}</button>
          {reached && <button className={`link ${styles.quiet}`} disabled={busy} onClick={remove}>Remove goal</button>}
        </>
      )}
      {open && (
        <form className={styles.form} onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape') setText(null) }}>
          <label className="field">
            Goal in kg
            <input autoFocus inputMode="decimal" autoComplete="off" value={text} aria-invalid={!!problem} aria-describedby={`${id}-goal-problem`} onChange={(e) => setText(e.target.value)} />
            {best > 0 && <span className="hint">Your best so far is {kg(best)} kg.</span>}
          </label>
          <p id={`${id}-goal-problem`} className="error" role="alert" hidden={!problem}>{problem}</p>
          <div className="row wrap">
            <button className="primary" disabled={busy}>Save goal</button>
            <button type="button" className="secondary" onClick={() => setText(null)}>Cancel</button>
            {goal && <button type="button" className={`link ${styles.quiet}`} disabled={busy} onClick={remove}>Remove goal</button>}
          </div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  )
}

/** How far along the goal is, and a forecast from the plan. */
function Way({ id, goal, first, now }: { id: string; goal: number; first: number | undefined; now: number | undefined }) {
  const { catalog, plan, settings, workouts, today } = useApp()
  const coming = comingLifts(plan, id)
  const start = first ?? settings.startWeights[id]
  const from = start ?? 0
  const at = now ?? from
  const forecast = forecastGoal({ goal, coming, weekdays: weekdaysOf(settings.week, workouts, id), step: catalog.get(id)?.step ?? 0 })
  // Without a first weight the plan counts from 0, which says nothing useful.
  const known = start !== undefined || forecast.kind === 'unplanned'
  return (
    <>
      <p className={`num ${styles.weight}`}>{kg(goal)} kg</p>
      {start !== undefined && (
        <div className={styles.way}>
          <div className="meter" aria-hidden="true"><i style={{ width: `${goalShare(from, at, goal) * 100}%` }} /></div>
          <p>
            <span className="muted">{now === undefined ? 'Starts at' : 'From'} {weightLabel(from).toLowerCase()}</span>
            <b className="num">{kg(Math.round((goal - at) * 100) / 100)} kg to go</b>
          </p>
        </div>
      )}
      {!known && <p className="muted">Do this exercise once, and you will see here when your plan could get you there.</p>}
      {known && forecast.kind === 'date' && (
        <p>
          If everything goes well, your plan gets there <b>{forecast.date === today ? 'today' : daysBetween(today, forecast.date) > 300 ? `in ${monthName(forecast.date, true)}` : `on ${dayLabel(forecast.date, today)}`}</b>.{' '}
          <span className="muted">This is a forecast. It counts on every planned day and every rep, and moves when you miss some.</span>
        </p>
      )}
      {known && forecast.kind === 'unplanned' && <p className="muted">This exercise is not planned on any day, so there is no date for your goal yet.</p>}
      {known && forecast.kind === 'far' && <p className="muted">With your plan this is more than 5 years away. A closer goal shows your progress sooner.</p>}
      {known && forecast.kind === 'still' && <p className="muted">The plan does not raise this weight by itself, so there is no date for your goal.</p>}
    </>
  )
}
