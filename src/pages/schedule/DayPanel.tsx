import { useState, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { daysBetween, longDate, relativeDate, weekdayIndex } from '../../lib/dates'
import { kg, plural, weightLabel } from '../../lib/format'
import { streakLabel, streakOf } from '../../lib/streak'
import type { PlannedDay } from '../../lib/progression'
import type { DateKey } from '../../types'
import { sessionSummary } from '../session/summary'
import { LOG_BACK_DAYS, aboutTime, dayStats, duration, isStarted, nextChanges } from './day'
import { recordLabel } from './reason'
import { More } from './More'
import { LogPast, OtherWorkout, useDoToday } from './OtherWorkout'
import css from './DayPanel.module.css'

interface Props {
  date: DateKey
  heading: Ref<HTMLHeadingElement>
  /** Called when a workout was chosen for today. */
  onChosen: () => void
}

/** What to do on the chosen day: start, go on, or look back. */
export function DayPanel({ date, heading, onChosen }: Props) {
  const { plan, today, settings, workout } = useApp()
  const day = plan.days.get(date)
  const planned = settings.week.some((id) => workout(id ?? undefined)?.items.length)
  const title = day ? day.name : date < today ? 'Nothing logged' : planned ? 'Rest day' : 'No workout planned'
  return (
    <section className={`card ${css.panel}`} aria-label={date === today ? 'Today' : longDate(date)}>
      <div>
        <p className="muted">{date === today ? `Today, ${longDate(date)}` : longDate(date)}</p>
        <h2 ref={heading} tabIndex={-1}>{title}</h2>
      </div>
      {!day ? <NoWorkout date={date} planned={planned} onChosen={onChosen} />
        : day.past ? <Past day={day} />
        : date === today ? <Today day={day} onChosen={onChosen} />
        : <Future day={day} onChosen={onChosen} />}
    </section>
  )
}

const useStats = (day: PlannedDay) => {
  const { logFor, catalog } = useApp()
  return dayStats(day, logFor(day.date), catalog)
}

function Pictures({ day }: { day: PlannedDay }) {
  return <div className={css.pictures}>{day.exercises.slice(0, 4).map((e) => <Picture key={e.exerciseId} id={e.exerciseId} />)}</div>
}

/** Text and button on the left, pictures on the right. On a phone the pictures come before the button. */
function Planned({ day, children }: { day: PlannedDay; children: ReactNode }) {
  const { exercises, sets } = useStats(day)
  return (
    <div className={css.planned}>
      <p className={css.facts}><span>{plural(exercises, 'exercise')}</span><span>{plural(sets, 'set')}</span><span>{aboutTime(sets, exercises)}</span></p>
      <Pictures day={day} />
      <div className={css.actions}>{children}</div>
    </div>
  )
}

function Today({ day, onChosen }: { day: PlannedDay; onChosen: () => void }) {
  const { workouts, settings, workout, logFor } = useApp()
  const { possible } = useDoToday(onChosen)
  const { sets, setsDone, exercises, exercisesDone } = useStats(day)
  const restDay = !workout(settings.week[weekdayIndex(day.date)] ?? undefined)?.items.length

  return (
    <>
      {day.done ? <Finished day={day} />
        : !setsDone ? <Planned day={day}><Link className={`primary ${css.big}`} to={`/workout/${day.date}`}>Start workout</Link></Planned>
        : (
          <>
            <div className={css.progress}>
              <p><b>{setsDone} of {sets} sets done</b><span className="muted">{aboutTime(sets - setsDone, exercises - exercisesDone)} left</span></p>
              <div className="meter" aria-hidden="true"><i style={{ width: `${(setsDone / sets) * 100}%` }} /></div>
            </div>
            <Link className={`primary ${css.big}`} to={`/workout/${day.date}`}>Continue workout</Link>
            <Records day={day} />
          </>
        )}
      {(!setsDone || workouts.some(possible)) && (
        <More key={day.workoutId} title={day.done ? 'Do more today' : setsDone ? 'Add another workout to today' : 'Do another workout today'}>
          <p className="muted">
            {setsDone ? 'The exercises are added to today, and the sets you finished stay.' : `This replaces ${day.name}, only for today.`} Your weekly plan does not change.
          </p>
          <OtherWorkout onChosen={onChosen} />
        </More>
      )}
      {restDay && logFor(day.date) && !setsDone && <RemoveLog date={day.date} label="Rest today instead" onRemoved={onChosen} />}
    </>
  )
}

/** Takes a workout without finished sets off its day. */
function RemoveLog({ date, label, onRemoved }: { date: DateKey; label: string; onRemoved?: () => void }) {
  const { uid, backend } = useApp()
  const { run, busy, error } = useAction()
  const remove = async () => { if (await run(() => backend.deleteLog(uid, date))) onRemoved?.() }
  return (
    <div>
      <button className="link" disabled={busy} onClick={() => void remove()}>{label}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

function Totals({ day }: { day: PlannedDay }) {
  const { minutes } = sessionSummary(useApp(), day.date)
  const { sets, setsDone, lifted, exercises, exercisesDone } = useStats(day)
  const of = (done: number, all: number) => (done === all ? String(all) : `${done} of ${all}`)
  return (
    <ul className={css.totals}>
      <li><b className="num">{of(setsDone, sets)}</b> {sets === 1 ? 'set' : 'sets'} done</li>
      <li><b className="num">{of(exercisesDone, exercises)}</b> {exercises === 1 ? 'exercise' : 'exercises'}</li>
      {lifted > 0 && <li><b className="num">{kg(lifted)}</b> kg lifted</li>}
      {minutes !== undefined && <li><b className="num">{duration(minutes)}</b> training</li>}
    </ul>
  )
}

function Records({ day }: { day: PlannedDay }) {
  const app = useApp()
  const { records } = sessionSummary(app, day.date)
  if (!records.length) return null
  return (
    <div>
      <h3>{records.length === 1 ? 'New record' : 'New records'}</h3>
      <ul className={css.ups}>
        {records.map(({ exerciseId, kinds }) => (
          <li key={exerciseId}>
            <span>{app.catalog.get(exerciseId)?.name ?? 'Unknown exercise'}<span className="muted small">{recordLabel(kinds, app.catalog.get(exerciseId)?.unit)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ChangeWorkout = ({ date }: { date: DateKey }) => <Link className={`secondary ${css.change}`} to={`/workout/${date}`}>Change this workout</Link>

function Finished({ day }: { day: PlannedDay }) {
  const { plan, catalog, today, logs } = useApp()
  const { current, countedOn } = streakOf(logs, today)
  const { up: ups, down, any: again } = nextChanges(plan, day)
  const name = (id: string) => catalog.get(id)?.name ?? 'Unknown exercise'
  return (
    <>
      <p className={`accent ${css.done}`}><Icon name="check" />Workout finished</p>
      <Totals day={day} />
      <p><b>{streakLabel(current)}</b><span className={`muted ${css.streak}`}>{countedOn === today ? 'This workout made the week count.' : 'This week already counted.'}</span></p>
      <Records day={day} />
      {ups.length > 0 && (
        <div>
          <h3>Going up next time</h3>
          <ul className={css.ups}>
            {ups.map((u) => (
              <li key={u.exerciseId}>
                <span>{name(u.exerciseId)}<span className="muted small">{relativeDate(u.date, today)}</span></span>
                <b className="num">{weightLabel(u.weight)}</b>
                <span className="accent num">+{kg(u.increase)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {down.length > 0 && <p className="muted">A little lighter next time: {down.map((d) => `${name(d.exerciseId)}, ${weightLabel(d.weight)}`).join('. ')}.</p>}
      {again && !ups.length && !down.length && <p className="muted">Your weights stay the same next time.</p>}
      <ChangeWorkout date={day.date} />
      <NextWorkout from={day.date} />
    </>
  )
}

function Past({ day }: { day: PlannedDay }) {
  const log = useApp().logFor(day.date)
  if (!isStarted(log)) {
    return (
      <>
        <p className="muted">No sets were ticked off on this day.</p>
        <Link className={`primary ${css.big}`} to={`/workout/${day.date}`}>Tick off your sets</Link>
        <RemoveLog date={day.date} label={`Remove ${day.name} from this day`} />
      </>
    )
  }
  return (
    <>
      <p className={`${day.done ? 'accent' : 'muted'} ${css.done}`}>{day.done && <Icon name="check" />}{day.done ? 'Workout finished' : 'Partly finished'}</p>
      <Totals day={day} />
      <Records day={day} />
      <ChangeWorkout date={day.date} />
    </>
  )
}

function Future({ day, onChosen }: { day: PlannedDay; onChosen: () => void }) {
  const { plan, today, workout } = useApp()
  const { adding, possible, choose, busy, error } = useDoToday(onChosen)
  const [asking, setAsking] = useState(false)
  const chosen = workout(day.workoutId)
  const current = plan.days.get(today)
  return (
    <Planned day={day}>
      {!chosen || !possible(chosen) ? <p className="muted">{adding ? 'Today already has these exercises.' : 'This is also the workout for today.'}</p>
        : asking && adding ? (
          <div className="stack" role="group" aria-label={`Add ${day.name} to today`}>
            <p>You already started {current?.name} today. {day.name} is added to it, and the sets you finished stay.</p>
            <div className="row wrap">
              <button className="primary" autoFocus disabled={busy} onClick={() => choose(chosen)}>Add {day.name} to today</button>
              <button className="secondary" onClick={() => setAsking(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <button className="secondary" disabled={busy} onClick={() => (adding ? setAsking(true) : choose(chosen))}>
              Do this workout today{!current ? '' : adding ? ' too' : ' instead'}
            </button>
            <p className="muted small">Your weekly plan does not change.</p>
          </>
        )}
      {error && <p className="error" role="alert">{error}</p>}
    </Planned>
  )
}

function NoWorkout({ date, planned, onChosen }: { date: DateKey; planned: boolean; onChosen: () => void }) {
  const { plan, today, workouts } = useApp()
  if (date < today) {
    if (daysBetween(date, today) > LOG_BACK_DAYS) return <p className="muted">There is no workout on this day.</p>
    return (
      <div>
        <h3>Log a workout you did</h3>
        {workouts.length > 0 && <p className="muted">Choose what you did, then tick off your sets.</p>}
        <LogPast date={date} />
      </div>
    )
  }
  return (
    <>
      {!planned && workouts.length > 0 && <p className="muted">Choose your training days in Plan your week below.</p>}
      <NextWorkout from={date} />
      {date === today && (
        <div>
          <h3>{planned ? 'Train anyway' : 'Train today'}</h3>
          {workouts.length > 0 && <p className="muted">Choose a workout, only for today.</p>}
          <OtherWorkout first={plan.nextDay()?.workoutId} onChosen={onChosen} />
        </div>
      )}
    </>
  )
}

/** A link to the first unfinished workout from a day on. */
function NextWorkout({ from }: { from: DateKey }) {
  const { plan, today } = useApp()
  const next = plan.nextDay(undefined, from)
  if (!next) return null
  return (
    <Link className={css.next} to={`/schedule/${next.date}`}>
      <Picture id={next.exercises[0]!.exerciseId} />
      <span><span className="muted small">Next workout, {relativeDate(next.date, today)}</span><b>{next.name}</b></span>
      <Icon name="right" />
    </Link>
  )
}
