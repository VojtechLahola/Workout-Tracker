import { useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { WEEKDAYS, addDays, dayMonth, isDateKey, longDate, mondayOf, relativeDate, weekdayIndex } from '../lib/dates'
import { kg, setsLabel } from '../lib/format'
import { PLAN_DAYS, type PlannedDay, type PlannedExercise } from '../lib/progression'
import type { DateKey } from '../types'
import { OtherWorkout } from './schedule/OtherWorkout'
import { isFirstTime, weightOn } from './schedule/reason'
import css from './Schedule.module.css'

export default function Schedule() {
  const { date } = useParams()
  const { plan, today, logs, workouts } = useApp()
  const heading = useRef<HTMLHeadingElement>(null)

  const firstWeek = mondayOf(logs[0] && logs[0].date < today ? logs[0].date : today)
  const lastDay = addDays(today, PLAN_DAYS - 1)
  const selected = isDateKey(date) && date >= firstWeek && date <= lastDay ? date : (plan.nextDay()?.date ?? today)
  const day = plan.days.get(selected)

  if (!workouts.length && !logs.length) return <><h1>Schedule</h1><FirstWorkout /></>
  return (
    <>
      <WeekPicker selected={selected} firstWeek={firstWeek} lastDay={lastDay} />
      <section className="card">
        <h2 ref={heading} tabIndex={-1} style={{ outline: 'none' }}>
          {selected === today ? 'Today' : longDate(selected)}{day ? `: ${day.name}` : selected >= today ? ': rest' : ''}
        </h2>
        <DaySummary date={selected} day={day} />
        {day && <ul className={css.list}>{day.exercises.map((e) => <ExerciseRow key={e.exerciseId} day={day} planned={e} />)}</ul>}
        {selected === today && <div className={css.more}><OtherWorkout onChosen={() => heading.current?.focus()} /></div>}
      </section>
      {workouts.length ? <WeekPlan /> : <FirstWorkout />}
    </>
  )
}

function WeekPicker({ selected, firstWeek, lastDay }: { selected: DateKey; firstWeek: DateKey; lastDay: DateKey }) {
  const { plan, today } = useApp()
  const navigate = useNavigate()
  const monday = mondayOf(selected)
  const thisWeek = mondayOf(today)
  const arrow = (weeks: 1 | -1) => {
    const target = addDays(monday, weeks * 7)
    return (
      <button className="square" aria-label={weeks < 0 ? 'Previous week' : 'Next week'} disabled={target < firstWeek || target > lastDay}
        onClick={() => navigate(`/schedule/${target === thisWeek ? today : target}`)}>
        <Icon name={weeks < 0 ? 'left' : 'right'} />
      </button>
    )
  }
  return (
    <section>
      <div className="row">
        <div className="grow">
          <h1>Schedule</h1>
          <p className="muted">{monday === thisWeek ? 'This week, ' : ''}{dayMonth(monday)} to {dayMonth(addDays(monday, 6))}</p>
        </div>
        {arrow(-1)}
        {arrow(1)}
      </div>
      <div className={css.week}>
        {WEEKDAYS.map((name, i) => {
          const date = addDays(monday, i)
          const day = plan.days.get(date)
          const text = day?.name ?? (date < today ? 'No log' : date > lastDay ? 'Later' : 'Rest')
          return (
            <button key={name} className={`${css.day} ${day ? '' : css.rest}`} aria-pressed={date === selected} disabled={date > lastDay}
              aria-label={`${date === today ? 'Today, ' : ''}${name} ${dayMonth(date)}, ${text}${day?.done ? ', done' : ''}`} onClick={() => navigate(`/schedule/${date}`)}>
              <span>{date === today ? 'Today' : name.slice(0, 3)}</span>
              <strong>{Number(date.slice(8))}</strong>
              <em>{text}</em>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** The line under the title of a day. */
function DaySummary({ date, day }: { date: DateKey; day: PlannedDay | undefined }) {
  const { plan, today, settings, workout } = useApp()
  if (day) {
    const text = day.past
      ? day.done ? 'Finished. These are the weights you lifted.' : day.exercises.some((e) => e.done) ? 'Partly finished. The exercises marked done show what you lifted.' : 'No exercise was finished on this day.'
      : day.done ? 'Workout done. Your next weights are updated.'
      : date === today ? 'Choose an exercise to see its weight and tick off your sets.' : 'Choose an exercise to see why it has this weight.'
    return <p className="muted">{text}</p>
  }
  if (date < today) return <p className="muted">Nothing was logged on this day.</p>
  const next = plan.nextDay(undefined, date)
  if (next) return <Link className="link" to={`/schedule/${next.date}`}>Next workout: {next.name}, {relativeDate(next.date, today)}</Link>
  return <p className="muted">{settings.week.some((id) => id && workout(id)) ? 'This is a rest day.' : 'No workouts are planned. Choose them below.'}</p>
}

function ExerciseRow({ day, planned }: { day: PlannedDay; planned: PlannedExercise }) {
  const app = useApp()
  const id = planned.exerciseId
  const exercise = app.catalog.get(id)
  const log = app.logFor(day.date)
  const setsDone = log?.entries[id]?.sets.filter((s) => s.done).length ?? 0
  const weight = weightOn(app, planned, log)

  let status = ''
  if (planned.done) status = 'Done'
  else if (setsDone) status = `${setsDone} of ${planned.sets} sets`
  else if (day.past) status = 'Not done'
  else if (!weight) status = ''
  else if (weight !== planned.weight) status = 'Your weight'
  else if (planned.increase) status = `Up ${kg(planned.increase)} kg`
  else status = isFirstTime(app.plan, id, day.date) ? 'Start weight' : 'Same weight'

  return (
    <li>
      <Link className={css.exercise} to={`/lift/${day.date}/${id}`}>
        <Picture id={id} />
        <div>
          <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
          <p className="muted">{setsLabel(planned.sets, planned.reps, exercise?.unit)}</p>
        </div>
        <div className={css.weight}>
          {weight ? <b>{kg(weight)} <small>kg</small></b>
            : weight === 0 ? <b className={css.words}>Body weight</b>
            : <b className={`${css.words} ${day.past ? 'muted' : 'accent'}`}>{day.date === app.today ? 'Set weight' : 'No weight yet'}</b>}
          {status && <p className={planned.done || status.startsWith('Up') ? 'accent' : 'muted'}>{status}</p>}
        </div>
      </Link>
    </li>
  )
}

function WeekPlan() {
  const { uid, backend, settings, workouts, today, logFor } = useApp()
  const save = useAction()
  const setDay = (index: number, workoutId: string) =>
    save.run(() => backend.updateSettings(uid, { week: settings.week.map((old, i) => (i === index ? workoutId || null : old)) }))
  const log = logFor(today)
  return (
    <section className="card">
      <h2>Plan your week</h2>
      <p className="muted">Choose a workout or rest for each day. It repeats every week.</p>
      <div className={css.plan}>
        {WEEKDAYS.map((name, i) => (
          <label key={name}>
            {name}
            <select value={workouts.some((w) => w.id === settings.week[i]) ? settings.week[i]! : ''} onChange={(e) => setDay(i, e.target.value)}>
              <option value="">Rest</option>
              {workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      {log && settings.week[weekdayIndex(today)] !== log.workoutId && (
        <p className={`muted ${css.note}`}>Today stays {log.name}, because you already chose or started it. The plan for {WEEKDAYS[weekdayIndex(today)]} counts from next week.</p>
      )}
      {save.error && <p className="error" role="alert">{save.error}</p>}
    </section>
  )
}

function FirstWorkout() {
  const { exercises } = useApp()
  return (
    <section className={`card ${css.start}`}>
      <h2>Build your first workout</h2>
      <p className="muted">Pick exercises by their pictures and choose the days you train. Your schedule then shows what to lift each day.</p>
      <div className={css.pictures}>{exercises.slice(0, 4).map((e) => <Picture key={e.id} id={e.id} />)}</div>
      <Link className="primary" to="/build">Build a workout</Link>
    </section>
  )
}
