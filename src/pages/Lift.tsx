import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useApp } from '../data/app'
import { daysBetween, isDateKey, relativeDate } from '../lib/dates'
import { kg, plural, setsLabel, weightLabel } from '../lib/format'
import { supersets } from '../lib/logEdit'
import { hitTarget, isDone, type PlannedDay } from '../lib/progression'
import { LastTime } from './lift/LastTime'
import { nextUnfinished } from './lift/history'
import { NumberField, stopTyping } from './lift/NumberField'
import { roundDone, turnOf } from './lift/order'
import { Plates } from './lift/Plates'
import { useRest } from './lift/rest'
import { RestBar } from './lift/RestBar'
import { RestLengths } from './lift/RestLengths'
import { unlockSound } from './lift/sound'
import { Steps } from './lift/Steps'
import { useLog } from './lift/useLog'
import { useSets } from './lift/useSets'
import { HowTo } from './schedule/HowTo'
import { weightReason } from './schedule/reason'
import { Note } from './session/tools/Note'
import css from './Lift.module.css'

export default function Lift() {
  const { date, exerciseId: id = '' } = useParams()
  const { plan, today, catalog } = useApp()
  const day = isDateKey(date) ? plan.days.get(date) : undefined
  const index = day?.exercises.findIndex((e) => e.exerciseId === id) ?? -1
  if (day && index >= 0) return <Exercise key={`${date}/${id}`} day={day} index={index} />
  const known = catalog.has(id)
  return (
    <>
      <h1>{catalog.get(id)?.name ?? 'Unknown exercise'}</h1>
      <section className="card stack">
        <p>This exercise is not planned {isDateKey(date) ? `for ${relativeDate(date, today)}` : 'for that day'}.</p>
        <div className="row wrap">
          <Link className="primary" to={day ? `/workout/${day.date}` : '/schedule'}>{day ? 'Go to the workout' : 'Go to your schedule'}</Link>
          {known && <Link className="secondary" to={`/progress/${id}`}>See progress</Link>}
        </div>
      </section>
    </>
  )
}

/** One exercise of a day, large. It can be changed today and on past days. */
function Exercise({ day, index }: { day: PlannedDay; index: number }) {
  const app = useApp()
  const { plan, today, catalog } = app
  const planned = day.exercises[index]!
  const id = planned.exerciseId
  const { log, update, error } = useLog(day.date)
  const { exercise, sets, weight, first, unit, entry: shown, weightOf, weightField, weightStepper, repsStepper, tick: tickSet, error: startError } = useSets(planned, day.date, log, update)
  const rest = useRest()
  const weightInput = useRef<HTMLInputElement>(null)
  const [askWeight, setAskWeight] = useState(false)

  // The way to the next exercise comes into view after the last set, and after a set of a superset.
  const actions = useRef<HTMLDivElement>(null)
  const nextTick = useRef<HTMLButtonElement>(null)
  const [goOn, setGoOn] = useState(false)
  useEffect(() => {
    if (goOn) actions.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [goOn])

  const name = exercise?.name ?? 'Unknown exercise'
  const isToday = day.date === today
  const editable = day.date <= today
  const onDate = (d: string) => (Math.abs(daysBetween(today, d)) > 1 ? `on ${relativeDate(d, today)}` : relativeDate(d, today))
  const entry = log?.entries[id]
  const amount = (reps: number) => plural(reps, unit.slice(0, -1))
  const done = isDone(entry)
  const nextSet = sets.findIndex((s) => !s.done)
  // The large weight is the one of the set to do now, and the sets after it with the same weight follow it.
  // Once every set is done it is the weight most sets had, for all of those.
  const main = done ? Math.max(0, sets.findIndex((_, i) => weightOf(i) === shown.weight)) : nextSet
  const big = weightOf(main)
  const stepper = weightStepper(main, done)

  // In a superset the other exercise comes next, also when there are sets left here.
  const group = supersets(day.exercises).find((g) => g.includes(planned)) ?? [planned]
  const turn = isToday ? turnOf(group, log) : undefined
  const partner = turn !== planned ? turn : undefined
  // On other days the order of the workout counts.
  const following = partner ?? (isToday ? nextUnfinished(day.exercises, index, log) : day.exercises[index + 1])
  const go = (isToday && done) || !!partner

  const tick = (set: number) => {
    if (weight === null && !sets[set]!.done) {
      setAskWeight(true)
      weightInput.current?.focus()
      return
    }
    stopTyping()
    const after = tickSet(set)
    if (!after || sets[set]!.done) return setGoOn(false)
    const round = roundDone(day.exercises, after, id)
    setGoOn(isDone(after.entries[id]) || turnOf(group, after) !== planned)
    if (!isToday) return
    unlockSound()
    const more = day.exercises.some((e) => !isDone(after.entries[e.exerciseId]))
    if (more && round) rest.start(app.settings.rests[id])
    else rest.stop()
  }

  const reason = () => {
    if (day.past && !(weight === null && !done)) return !isDone(entry) ? 'You did not finish this exercise.' : hitTarget(entry) ? 'You finished every set.' : `You finished every set, some with fewer ${unit} than planned.`
    if (isDone(entry)) {
      const next = plan.upcoming(id).find((p) => p.date > day.date)
      const missed = !hitTarget(entry) && weight !== 0 ? ` Some sets were below ${amount(entry.target)}, so the count starts again.` : ''
      return `Done.${missed}${next ? ` Next time: ${weightLabel(next.weight)}, ${onDate(next.date)}.` : ''}`
    }
    if (weight === null) {
      return editable ? 'Choose the weight you want to start with. Type it or use the buttons. After that it is calculated for you.' : 'This exercise has no start weight yet. You can set it on the day you do it, or when you edit the workout.'
    }
    if (big !== planned.weight && !first) return `The plan says ${planned.weight ? weightLabel(planned.weight) : 'body weight'}. Your own weight is used from here on.`
    return weightReason({ ...planned, weight: big ?? weight }, exercise, { first, certain: plan.upcoming(id)[0]?.date === day.date })
  }

  // What to do or what happened stands with the weight and the sets. Why it is this weight can wait below.
  const why = !day.past && !done && weight !== null
  return (
    <>
      <div className={css.lift}>
        <div className={css.back}><Back to={`/workout/${day.date}`}>{`${day.name}, ${relativeDate(day.date, today)}`}</Back></div>
        <Picture key={id} id={id} className={css.picture} />
        <div className={css.title}>
          <h1>{name}</h1>
          <p className="muted">{setsLabel(planned.sets, planned.reps, unit)}</p>
          {!isToday && editable && <p className="small">You are editing this day.</p>}
        </div>
        {day.exercises.length > 1 && <div className={css.steps}><Steps day={day} index={index} log={log} /></div>}

        <section className={`card ${css.main}`}>
          <h2>{day.past ? (sets.some((s) => s.done) ? 'You lifted this' : 'Planned') : 'Lift this'} {onDate(day.date)}</h2>
          <div className={`num ${css.big} ${editable ? '' : css.readOnly}`}>
            {editable && <button className="square" aria-label="Lower the weight" disabled={!stepper.down} onClick={() => { stopTyping(); stepper.onStep(-1) }}><Icon name="minus" /></button>}
            {big === 0 ? <strong className={`${css.number} ${css.words}`}>Body weight</strong>
              : editable ? (
                <label className={`${css.number} ${big && String(big).length > 4 ? css.long : ''}`}>
                  <NumberField ref={weightInput} label="Weight in kg" snug {...weightField(main, done)} /><small>kg</small>
                </label>
              )
              : big === null ? <strong className={`${css.number} ${css.words}`}>No weight yet</strong>
              : <strong className={css.number}>{kg(big)}<small>kg</small></strong>}
            {editable && <button className="square" aria-label="Raise the weight" disabled={!stepper.up} onClick={() => { stopTyping(); stepper.onStep(1) }}><Icon name="plus" /></button>}
          </div>
          {askWeight && weight === null && <p className="error" role="alert">Set your weight first, then tick off the set.</p>}
          {!why && !(isToday && done) && <p className={`muted ${css.note}`}>{reason()}</p>}
          {!day.past && !!big && exercise?.equipment === 'barbell' && <Plates weight={big} />}

          {editable && (
            <ul className={css.sets}>
              {sets.map((set, i) => {
                const own = weightOf(i)
                const reps = repsStepper(i)
                return (
                  <li key={i} className={set.done ? css.done : i === nextSet ? css.next : ''}>
                    <span className="grow"><b><span className={css.word}>Set </span>{i + 1}</b>{own !== null && own !== big && <small className="num">{weightLabel(own)}</small>}</span>
                    <button className="square" aria-label={`Fewer ${unit} in set ${i + 1}`} disabled={!reps.down} onClick={() => reps.onStep(-1)}><Icon name="minus" /></button>
                    <span className={`num ${unit === 'seconds' ? css.seconds : css.reps}`} aria-live="polite">{amount(set.reps)}</span>
                    <button className="square" aria-label={`More ${unit} in set ${i + 1}`} disabled={!reps.up} onClick={() => reps.onStep(1)}><Icon name="plus" /></button>
                    <button ref={i === nextSet ? nextTick : undefined} className={css.tick} aria-label={`Set ${i + 1} done`} aria-pressed={set.done} onClick={() => tick(i)}>{set.done && <Icon name="check" />}</button>
                  </li>
                )
              })}
            </ul>
          )}
          {(error ?? startError) && <p className="error" role="alert">{error ?? startError}</p>}

          <div className={css.actions} ref={actions}>
            {isToday && done && <p>{reason()}</p>}
            {following
              ? <Link className={go ? 'primary' : 'secondary'} to={`/lift/${day.date}/${following.exerciseId}`}>{partner ? 'Superset, next' : 'Next'}: {catalog.get(following.exerciseId)?.name ?? 'Unknown exercise'}</Link>
              : <Link className={go ? 'primary' : 'secondary'} to={`/workout/${day.date}`}>{isToday && done ? 'Finish workout' : 'Back to the workout'}</Link>}
            {weight === null && !isToday && !day.past && app.workout(day.workoutId) && <Link className="secondary" to={`/build/${day.workoutId}`}>Edit the workout</Link>}
          </div>
        </section>

        <div className={css.side}>
          <Note exerciseId={id} />
          {why && <section className="card"><h2>{weight ? 'Why this weight' : 'No extra weight'}</h2><p className={`muted ${css.why}`}>{reason()}</p></section>}
          <LastTime id={id} exercise={exercise} date={day.date} />
          {isToday && <RestLengths rest={rest} exerciseId={id} />}
        </div>
      </div>
      {exercise && !exercise.own && <HowTo exercise={exercise} />}
      {isToday && <RestBar rest={rest.rest} onAdd={rest.add} onClose={() => { rest.stop(); nextTick.current?.focus({ preventScroll: true }) }} />}
    </>
  )
}
