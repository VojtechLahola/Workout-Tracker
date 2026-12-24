import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Back } from '../../components/Back'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { isDateKey, longDate } from '../../lib/dates'
import { kg, plural } from '../../lib/format'
import { supersets } from '../../lib/logEdit'
import { isDone, type PlannedDay, type PlannedExercise } from '../../lib/progression'
import type { DateKey, WorkoutLog } from '../../types'
import { currentOf, roundDone, turnOf } from '../lift/order'
import { useRest } from '../lift/rest'
import { RestBar } from '../lift/RestBar'
import { RestLengths } from '../lift/RestLengths'
import { unlockSound } from '../lift/sound'
import { useLog } from '../lift/useLog'
import { Confirm } from '../people/Confirm'
import { ChooseWorkout } from './ChooseWorkout'
import { Clock } from './Clock'
import { ExerciseBlock } from './ExerciseBlock'
import { Finish } from './Finish'
import { Preview } from './Preview'
import css from './Session.module.css'
import { sessionSummary } from './summary'
import { AddExercise } from './tools/AddExercise'
import { useAwake } from './useAwake'

/** The whole workout of a day on one screen: do it today, correct it later, or look at what is coming. */
export default function Session() {
  const { date } = useParams()
  const { today, plan } = useApp()
  if (!isDateKey(date)) {
    return (
      <>
        <h1>This day does not exist</h1>
        <div><Link className="primary" to="/schedule">Go to your schedule</Link></div>
      </>
    )
  }
  const day = plan.days.get(date)
  if (date > today && day) return <Preview day={day} />
  return <OpenDay key={date} date={date} />
}

const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

function OpenDay({ date }: { date: DateKey }) {
  const app = useApp()
  const { log, update, error } = useLog(date)
  const day = app.plan.days.get(date)
  if (!day && !log) return <ChooseWorkout date={date} />
  // A log without exercises has no day in the plan.
  return <Workout day={day ?? { date, workoutId: log!.workoutId, name: log!.name, exercises: [], done: false, past: date < app.today }} log={log} update={update} error={error} />
}

function Workout({ day, log, update, error }: { day: PlannedDay } & ReturnType<typeof useLog>) {
  const app = useApp()
  const { date, exercises } = day
  const isToday = date === app.today
  const navigate = useNavigate()
  const rest = useRest()
  const remove = useAction()
  const list = useRef<HTMLDivElement>(null)
  const finish = useRef<HTMLDivElement>(null)

  const summary = useMemo(() => sessionSummary(app, date, log), [app, date, log])
  const { sets, setsDone } = summary
  const finished = exercises.length > 0 && exercises.every((e) => isDone(log?.entries[e.exerciseId]))
  const [used, setUsed] = useState<string>()
  const current = isToday ? currentOf(exercises, log, used)?.exerciseId : undefined
  useAwake(isToday && !!log?.startedAt && !finished)

  // After a tick, whatever comes next is brought into view.
  const [ticks, setTicks] = useState(0)
  useEffect(() => {
    if (!ticks) return
    const target = finished ? finish.current : list.current?.querySelector<HTMLElement>('[data-current]')
    target?.scrollIntoView({ block: finished ? 'start' : 'nearest', behavior: smooth() })
    // A set that folded away takes the focus with it.
    if (document.activeElement === document.body) (finished ? target : target?.querySelector<HTMLElement>('[aria-pressed=false]'))?.focus({ preventScroll: true })
  }, [ticks]) // eslint-disable-line react-hooks/exhaustive-deps

  const onTick = (id: string, done: boolean, after: WorkoutLog) => {
    setUsed(id)
    if (!isToday || !done) return
    setTicks((n) => n + 1)
    unlockSound()
    const more = exercises.some((e) => !isDone(after.entries[e.exerciseId]))
    if (more && roundDone(exercises, after, id)) rest.start(app.settings.rests[id])
    else rest.stop()
  }
  const removeDay = async () => {
    if (await remove.run(() => app.backend.deleteLog(app.uid, date))) {
      if (isToday) rest.stop()
      navigate(`/schedule/${date}`)
    }
  }

  const left = sets - setsDone
  const isCurrent = (group: PlannedExercise[]) => group.some((e) => e.exerciseId === current)
  return (
    <>
      <div className="head">
        <Back to={`/schedule/${date}`}>Schedule</Back>
        <h1>{day.name}</h1>
        <p className="muted">{isToday ? `Today, ${longDate(date)}` : longDate(date)}</p>
        {!isToday && <p>You are editing a past day. Changes are saved right away, and your coming weights follow.</p>}
      </div>

      {sets > 0 && (
        <div className={css.status}>
          <p><b className="num">{setsDone} of {plural(sets, 'set')} done</b>{summary.lifted > 0 && <span className="muted num">{kg(summary.lifted)} kg</span>}<Clock log={log} finished={!isToday || finished} /></p>
          <div className="meter" aria-hidden="true"><i style={{ width: `${(setsDone / sets) * 100}%` }} /></div>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {isToday && finished && <Finish ref={finish} day={day} summary={summary} />}

      {exercises.length === 0 && <p className="card">There are no exercises yet. Add the first one, and choose the weight you want to use.</p>}
      <div className={css.body}>
        <div ref={list} className={css.list}>
          {supersets(exercises).map((group) => (
            // The key stays the same when two exercises of a superset trade places.
            <section key={group.map((e) => e.exerciseId).sort()[0]} className={`card ${css.group} ${isCurrent(group) ? css.current : ''}`} aria-label={group.length > 1 ? 'Superset' : undefined}>
              {group.length > 1 && <p className={css.label}><b>Superset</b>{isToday && turnOf(group, log) && <span className="muted small">{group.length === 2 ? 'Take turns, rest after both' : 'Take turns, rest after the last'}</span>}</p>}
              {group.map((e) => (
                <ExerciseBlock key={e.exerciseId} day={day} planned={e} log={log} update={update} current={e.exerciseId === current} near={isCurrent(group)}
                  record={summary.records.some((r) => r.exerciseId === e.exerciseId)} onTick={onTick} />
              ))}
            </section>
          ))}
        </div>

        <div className={css.side}>
          <div className={css.end}>
            <AddExercise log={log} update={update} />
            {isToday && setsDone > 0 && !finished && (
              <>
                <Link className="secondary" to={`/schedule/${date}`} onClick={rest.stop}>Finish now</Link>
                <p className="muted small">{plural(left, 'set')} {left === 1 ? 'is' : 'are'} not done. Everything you ticked off is already saved.</p>
              </>
            )}
          </div>
          {isToday && !finished && exercises.length > 0 && <RestLengths rest={rest} />}
          {log && (
            <Confirm label="Delete this workout" title={`Delete ${day.name} ${isToday ? 'of today' : `of ${longDate(date)}`}?`} busy={remove.busy} error={remove.error} onConfirm={() => void removeDay()}
              text={isToday ? 'The sets you ticked off today are gone after this. Your weekly plan stays.' : 'Its sets no longer count for your progress, records and coming weights. This cannot be undone.'} />
          )}
        </div>
      </div>
      {isToday && <RestBar rest={rest.rest} onAdd={rest.add} onClose={rest.stop} />}
    </>
  )
}
