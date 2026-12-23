import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { daysBetween, isDateKey, relativeDate } from '../lib/dates'
import { kg, plural, setsLabel, weightLabel } from '../lib/format'
import { emptyEntry, hitTarget, isDone } from '../lib/progression'
import type { LoggedExercise } from '../types'
import { LastTime } from './lift/LastTime'
import { nextUnfinished } from './lift/history'
import { Plates } from './lift/Plates'
import { REST_LENGTHS, clock, useRest } from './lift/rest'
import { RestBar } from './lift/RestBar'
import { Steps } from './lift/Steps'
import { useTodayLog } from './lift/useTodayLog'
import { HowTo } from './schedule/HowTo'
import { isFirstTime, weightOn, weightReason } from './schedule/reason'
import { WeightInput } from './schedule/WeightInput'
import css from './Lift.module.css'

export default function Lift() {
  const { date, exerciseId: id = '' } = useParams()
  const app = useApp()
  const { plan, today, catalog } = app
  const { log: todayLog, update, error } = useTodayLog()
  const saveStart = useAction()
  const rest = useRest()
  const weightField = useRef<HTMLInputElement>(null)
  const [askWeight, setAskWeight] = useState(false)
  useEffect(() => setAskWeight(false), [date, id])

  // The way to the next exercise comes into view after the last set.
  const actions = useRef<HTMLDivElement>(null)
  const nextTick = useRef<HTMLButtonElement>(null)
  const [justFinished, setJustFinished] = useState(false)
  useEffect(() => setJustFinished(false), [date, id])
  useEffect(() => {
    if (justFinished) actions.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [justFinished])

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
  const sets = entry?.sets ?? emptyEntry(planned).sets
  const done = isDone(entry)
  const nextSet = sets.findIndex((s) => !s.done)
  // Past and coming days are only looked at, so there the order of the workout counts.
  const following = isToday ? nextUnfinished(day.exercises, index, log) : day.exercises[index + 1]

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
    const lastSet = !sets[set]!.done && sets.every((s, i) => i === set || s.done)
    setJustFinished(lastSet)
    if (sets[set]!.done) return
    if (lastSet && !following) rest.stop()
    else rest.start()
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

  // What to do or what happened stands with the weight and the sets. Why it is this weight can wait below.
  const why = !day.past && !done && weight !== null
  return (
    <>
      <div className={css.lift}>
        <div className={css.back}><Back to={`/schedule/${day.date}`}>{`${day.name}, ${relativeDate(day.date, today)}`}</Back></div>
        <Picture key={id} id={id} className={css.picture} />
        <div className={css.title}>
          <h1>{name}</h1>
          <p className="muted">{setsLabel(planned.sets, planned.reps, unit)}</p>
        </div>
        {day.exercises.length > 1 && <div className={css.steps}><Steps day={day} index={index} log={log} /></div>}

        <section className={`card ${css.main}`}>
          <h2>{day.past ? (sets.some((s) => s.done) ? 'You lifted this' : 'Planned') : 'Lift this'} {onDate(day.date)}</h2>
          <div className={`num ${css.big} ${isToday ? '' : css.readOnly}`}>
            {isToday && <button className="square" aria-label="Lower the weight" disabled={!weight || lower(weight) === weight} onClick={() => changeWeight(lower)}><Icon name="minus" /></button>}
            {weight === 0 ? <strong className={`${css.number} ${css.words}`}>Body weight</strong>
              : isToday ? <WeightInput key={id} ref={weightField} weight={weight ?? 0} onChange={(w) => changeWeight(() => w)} />
              : weight === null ? <strong className={`${css.number} ${css.words}`}>No weight yet</strong>
              : <strong className={css.number}>{kg(weight)}<small>kg</small></strong>}
            {isToday && <button className="square" aria-label="Raise the weight" disabled={(weight ?? 0) + step > 999} onClick={() => changeWeight((old) => old + step)}><Icon name="plus" /></button>}
          </div>
          {askWeight && weight === null && <p className="error" role="alert">Set your weight first, then tick off the set.</p>}
          {!why && !(isToday && done) && <p className={`muted ${css.note}`}>{reason()}</p>}
          {!day.past && !!weight && exercise?.equipment === 'barbell' && <Plates weight={weight} />}

          {(isToday || entry) && (
            <ul className={`${css.sets} ${isToday ? '' : css.readOnly}`}>
              {isToday ? sets.map((set, i) => (
                <li key={i} className={set.done ? css.done : i === nextSet ? css.next : ''}>
                  <b className="grow"><span className={css.word}>Set </span>{i + 1}</b>
                  <button className="square" aria-label={`Fewer ${unit} in set ${i + 1}`} disabled={set.reps === 0} onClick={() => changeReps(i, unit === 'seconds' ? -5 : -1)}><Icon name="minus" /></button>
                  <span className={`num ${unit === 'seconds' ? css.seconds : css.reps}`} aria-live="polite">{amount(set.reps)}</span>
                  <button className="square" aria-label={`More ${unit} in set ${i + 1}`} onClick={() => changeReps(i, unit === 'seconds' ? 5 : 1)}><Icon name="plus" /></button>
                  <button ref={i === nextSet ? nextTick : undefined} className={css.tick} aria-label={`Set ${i + 1} done`} aria-pressed={set.done} onClick={() => tick(i)}>{set.done && <Icon name="check" />}</button>
                </li>
              )) : sets.map((set, i) => (
                <li key={i}><b className="grow">Set {i + 1}</b><span className={set.done ? '' : 'muted'}>{set.done ? amount(set.reps) : 'Not done'}</span></li>
              ))}
            </ul>
          )}
          {(error ?? saveStart.error) && <p className="error" role="alert">{error ?? saveStart.error}</p>}

          <div className={css.actions} ref={actions}>
            {isToday && done && <p>{reason()}</p>}
            {following
              ? <Link className={isToday && done ? 'primary' : 'secondary'} to={`/lift/${day.date}/${following.exerciseId}`}>Next: {catalog.get(following.exerciseId)?.name ?? 'Unknown exercise'}</Link>
              : <Link className={isToday && done ? 'primary' : 'secondary'} to={`/schedule/${day.date}`}>{isToday && done ? 'Finish workout' : 'Back to the workout'}</Link>}
            {weight === null && !isToday && !day.past && app.workout(day.workoutId) && <Link className="secondary" to={`/build/${day.workoutId}`}>Edit the workout</Link>}
          </div>
        </section>

        <div className={css.side}>
          {why && <section className="card"><h2>{weight ? 'Why this weight' : 'No extra weight'}</h2><p className={`muted ${css.why}`}>{reason()}</p></section>}
          <LastTime id={id} exercise={exercise} date={day.date} />
          {isToday && (
            <section className="card">
              <h2 id="rest-title">Rest between sets</h2>
              <div className={css.lengths} role="group" aria-labelledby="rest-title">
                {REST_LENGTHS.map((s) => <button key={s} className="chip num" aria-pressed={rest.length === s} onClick={() => rest.choose(s)}>{s ? clock(s) : 'Off'}</button>)}
              </div>
              <p className="muted small">{rest.length ? 'The countdown starts when you tick off a set.' : 'No countdown after a set.'}</p>
            </section>
          )}
        </div>
      </div>
      {exercise && <HowTo key={id} exercise={exercise} />}
      <RestBar rest={rest.rest} onAdd={rest.add} onClose={() => { rest.stop(); nextTick.current?.focus({ preventScroll: true }) }} />
    </>
  )
}
