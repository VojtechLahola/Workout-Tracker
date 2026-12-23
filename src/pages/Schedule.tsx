import { useEffect, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useApp } from '../data/app'
import { WEEKDAYS, addDays, dayMonth, isDateKey, mondayOf } from '../lib/dates'
import { kg, setsLabel } from '../lib/format'
import { PLAN_DAYS, type PlannedDay, type PlannedExercise } from '../lib/progression'
import type { DateKey } from '../types'
import { DayPanel } from './schedule/DayPanel'
import { isFirstTime, weightOn } from './schedule/reason'
import { WeekPlan } from './schedule/WeekPlan'
import css from './Schedule.module.css'

export default function Schedule() {
  const { date } = useParams()
  const { plan, today, logs, workouts } = useApp()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)

  const firstWeek = mondayOf(logs[0] && logs[0].date < today ? logs[0].date : today)
  const lastDay = addDays(today, PLAN_DAYS - 1)
  const selected = isDateKey(date) && date >= firstWeek && date <= lastDay ? date : today
  const day = plan.days.get(selected)
  // The panel of today can still have to open, so the focus moves once it is there.
  const focusToday = useRef(false)
  const showToday = () => {
    focusToday.current = true
    navigate(`/schedule/${today}`)
  }
  useEffect(() => {
    if (!focusToday.current || selected !== today) return
    focusToday.current = false
    heading.current?.focus()
  })

  if (!workouts.length && !logs.length) return <><h1>Schedule</h1><FirstWorkout /></>
  return (
    <>
      <WeekPicker selected={selected} firstWeek={firstWeek} lastDay={lastDay} />
      {(workouts.length > 0 || day || selected < today) && <DayPanel key={selected} date={selected} heading={heading} onChosen={showToday} />}
      {day && (
        <section>
          <h2 className={css.title}>Exercises</h2>
          <ul className="rows">{day.exercises.map((e) => <ExerciseRow key={e.exerciseId} day={day} planned={e} />)}</ul>
        </section>
      )}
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
        {monday !== thisWeek && <button className={`secondary ${css.today}`} onClick={() => navigate(`/schedule/${today}`)}>Today</button>}
        {arrow(-1)}
        {arrow(1)}
      </div>
      <div className={css.week}>
        {WEEKDAYS.map((name, i) => {
          const date = addDays(monday, i)
          const day = plan.days.get(date)
          const text = day?.name ?? (date < today ? 'No log' : date > lastDay ? 'Later' : 'Rest')
          return (
            <button key={name} className={`${css.day} ${day ? '' : css.rest} ${day?.done ? css.done : ''}`} aria-pressed={date === selected} disabled={date > lastDay}
              aria-label={`${date === today ? 'Today, ' : ''}${name} ${dayMonth(date)}, ${text}${day?.done ? ', done' : ''}`} onClick={() => navigate(`/schedule/${date}`)}>
              <span className={date === today ? 'accent' : ''}>{date === today ? 'Today' : name.slice(0, 3)}</span>
              <strong>{Number(date.slice(8))}</strong>
              {day && <Icon name={day.done ? 'check' : 'workouts'} />}
              <em>{text}</em>
            </button>
          )
        })}
      </div>
    </section>
  )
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
          {weight ? <b className="num">{kg(weight)} <small>kg</small></b>
            : weight === 0 ? <b className={css.words}>Body weight</b>
            : <b className={`${css.words} ${day.past ? 'muted' : 'accent'}`}>{day.date === app.today ? 'Set weight' : 'No weight yet'}</b>}
          {status && <p className={planned.done || status.startsWith('Up') ? 'accent' : 'muted'}>{planned.done && <Icon name="check" />}{status}</p>}
        </div>
      </Link>
    </li>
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
