import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { daysBetween, isDateKey, relativeDate } from '../lib/dates'
import { kg, plural, setsLabel, weightLabel } from '../lib/format'
import { emptyEntry, emptyLog, hitTarget, isDone } from '../lib/progression'
import type { LoggedExercise, WorkoutLog } from '../types'
import { HowTo } from './schedule/HowTo'
import { isFirstTime, weightOn, weightReason } from './schedule/reason'
import { WeightInput } from './schedule/WeightInput'
import css from './Lift.module.css'

/**
 * Today's log, and a way to change it. Each change builds on the one before, even when the saved data has not come back yet.
 * One second after the last change the saved log is shown again, with anything another device did.
 */
function useTodayLog() {
  const { uid, backend, today, logFor, plan, workout } = useApp()
  const latest = useRef<WorkoutLog | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [draft, setDraft] = useState<WorkoutLog | null>(null)
  const save = useAction()
  useEffect(() => () => clearTimeout(timer.current), [])

  const keep = (log: WorkoutLog | null) => { latest.current = log; setDraft(log) }
  const update = (change: (log: WorkoutLog) => WorkoutLog) => {
    const planned = workout(plan.days.get(today)?.workoutId)
    const base = (latest.current?.date === today ? latest.current : logFor(today)) ?? (planned && emptyLog(today, planned))
    if (!base) return
    const log = change(base)
    keep(log)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => keep(null), 1000)
    void save.run(() => backend.saveLog(uid, log))
  }
  return { log: draft?.date === today ? draft : logFor(today), update, error: save.error }
}

export default function Lift() {
  const { date, exerciseId: id = '' } = useParams()
  const app = useApp()
  const { plan, today, catalog } = app
  const { log: todayLog, update, error } = useTodayLog()
  const saveStart = useAction()
  const weightField = useRef<HTMLInputElement>(null)
  const [askWeight, setAskWeight] = useState(false)
  useEffect(() => setAskWeight(false), [date, id])

  const exercise = catalog.get(id)
  const name = exercise?.name ?? 'Unknown exercise'
  const day = isDateKey(date) ? plan.days.get(date) : undefined
  const index = day?.exercises.findIndex((e) => e.exerciseId === id) ?? -1
  const planned = day?.exercises[index]
  if (!day || !planned) {
    return (
      <>
        <h1>{name}</h1>
        <section className="card stack">
          <p>This exercise is not planned {isDateKey(date) ? `for ${relativeDate(date, today)}` : 'for that day'}.</p>
          <div className="row wrap">
            <Link className="primary" to="/schedule">Go to your schedule</Link>
            {exercise && <Link className="secondary" to={`/progress/${id}`}>See progress</Link>}
          </div>
        </section>
      </>
    )
  }

  const isToday = day.date === today
  const onDate = (d: string) => (Math.abs(daysBetween(today, d)) > 1 ? `on ${relativeDate(d, today)}` : relativeDate(d, today))
  const log = isToday ? todayLog : app.logFor(day.date)
  const entry = log?.entries[id]
  const weight = weightOn(app, planned, log)
  const first = isFirstTime(plan, id, day.date)
  const unit = exercise?.unit ?? 'reps'
  const amount = (reps: number) => plural(reps, unit.slice(0, -1))
  const following = day.exercises[index + 1]

  const change = (edit: (entry: LoggedExercise) => LoggedExercise) =>
    update((l) => ({ ...l, entries: { ...l.entries, [id]: edit(l.entries[id] ?? emptyEntry(planned)) } }))

  /** The first weight ever used is also the start weight, so it is kept when the exercise is not finished today. */
  const changeWeight = (pick: (old: number) => number) => {
    let picked = 0
    change((e) => ({ ...e, weight: (picked = Math.round(pick(e.weight) * 100) / 100) }))
    setAskWeight(false)
    if (first) void saveStart.run(() => app.backend.updateSettings(app.uid, { startWeights: { ...app.settings.startWeights, [id]: picked } }))
  }
  const step = exercise?.step ?? 2.5
  // A typed weight can be lighter than one step. Lowering it then does nothing.
  const lower = (old: number) => Math.max(exercise?.weighted ? Math.min(step, old) : 0, old - step)

  const changeReps = (set: number, by: number) =>
    change((e) => ({ ...e, sets: e.sets.map((s, i) => (i === set ? { ...s, reps: Math.min(999, Math.max(0, s.reps + by)) } : s)) }))
  const tick = (set: number) => {
    if (weight === null) {
      setAskWeight(true)
      weightField.current?.focus()
      return
    }
    change((e) => ({ ...e, sets: e.sets.map((s, i) => (i === set ? { ...s, done: !s.done } : s)) }))
  }

  const reason = () => {
    if (day.past) return !isDone(entry) ? 'You did not finish this exercise.' : hitTarget(entry) ? 'You finished every set.' : `You finished every set, some with fewer ${unit} than planned.`
    if (isDone(entry)) {
      const next = plan.upcoming(id).find((p) => p.date > day.date)
      const missed = !hitTarget(entry) && weight !== 0 ? ` Some sets were below ${amount(entry.target)}, so the count starts again.` : ''
      return `Done.${missed}${next ? ` Next time: ${weightLabel(next.weight)}, ${onDate(next.date)}.` : ''}`
    }
    if (weight === null) {
      return isToday ? 'Choose the weight you want to start with. Type it or use the buttons. After that it is calculated for you.' : 'This exercise has no start weight yet. You can set it on the day you do it, or when you edit the workout.'
    }
    if (weight !== planned.weight && !first) return `The plan says ${planned.weight ? weightLabel(planned.weight) : 'body weight'}. Your own weight is used from here on once you finish.`
    return weightReason({ ...planned, weight }, exercise, { first, certain: plan.upcoming(id)[0]?.date === day.date })
  }

  const sets = entry?.sets ?? emptyEntry(planned).sets
  return (
    <>
      <section>
        <Link className="link" to={`/schedule/${day.date}`}>Back to {day.name}, {relativeDate(day.date, today)}</Link>
        <h1>{name}</h1>
      </section>
      <section className={css.lift}>
        <Picture id={id} className={css.picture} />
        <div className="card">
          <h2>{day.past ? (isDone(entry) ? 'You lifted this' : 'Planned') : 'Lift this'} {onDate(day.date)}</h2>
          <div className={`${css.big} ${isToday ? '' : css.readOnly}`}>
            {isToday && <button className="square" aria-label="Lower the weight" disabled={!weight || lower(weight) === weight} onClick={() => changeWeight(lower)}>−</button>}
            {weight === 0 ? <strong className={`${css.number} ${css.words}`}>Body weight</strong>
              : isToday ? <WeightInput key={id} ref={weightField} weight={weight ?? 0} onChange={(w) => changeWeight(() => w)} />
              : weight === null ? <strong className={`${css.number} ${css.words}`}>No weight yet</strong>
              : <strong className={css.number}>{kg(weight)}<small>kg</small></strong>}
            {isToday && <button className="square" aria-label="Raise the weight" disabled={(weight ?? 0) + step > 999} onClick={() => changeWeight((old) => old + step)}>+</button>}
          </div>
          {askWeight && weight === null && <p className="error" role="alert">Set your weight first, then tick off the set.</p>}
          <p className="muted">{reason()}</p>

          <ul className={css.sets}>
            {isToday ? sets.map((set, i) => (
              <li key={i}>
                <b className="grow">Set {i + 1}</b>
                <button className="square" aria-label={`Fewer ${unit} in set ${i + 1}`} disabled={set.reps === 0} onClick={() => changeReps(i, unit === 'seconds' ? -5 : -1)}>−</button>
                <span className={unit === 'seconds' ? css.seconds : css.reps} aria-live="polite">{amount(set.reps)}</span>
                <button className="square" aria-label={`More ${unit} in set ${i + 1}`} onClick={() => changeReps(i, unit === 'seconds' ? 5 : 1)}>+</button>
                <button className={css.tick} aria-label={`Set ${i + 1} done`} aria-pressed={set.done} onClick={() => tick(i)}>{set.done && <Icon name="check" />}</button>
              </li>
            )) : entry ? sets.map((set, i) => (
              <li key={i}><b className="grow">Set {i + 1}</b><span className={set.done ? '' : 'muted'}>{set.done ? amount(set.reps) : 'Not done'}</span></li>
            )) : <li><b>{setsLabel(planned.sets, planned.reps, unit)}</b></li>}
          </ul>
          {(error ?? saveStart.error) && <p className="error" role="alert">{error ?? saveStart.error}</p>}

          <div className={`row wrap ${css.actions}`}>
            {following
              ? <Link className="primary" to={`/lift/${day.date}/${following.exerciseId}`}>Next: {catalog.get(following.exerciseId)?.name ?? 'Unknown exercise'}</Link>
              : <Link className="primary" to={`/schedule/${day.date}`}>Back to the workout</Link>}
            <Link className="secondary" to={`/progress/${id}`}>See progress</Link>
            {weight === null && !isToday && !day.past && app.workout(day.workoutId) && <Link className="secondary" to={`/build/${day.workoutId}`}>Edit the workout</Link>}
          </div>
        </div>
      </section>
      {exercise && <HowTo key={id} exercise={exercise} />}
    </>
  )
}
