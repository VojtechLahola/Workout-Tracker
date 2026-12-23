import { useState, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { longDate, relativeDate } from '../../lib/dates'
import { kg, plural, weightLabel } from '../../lib/format'
import { streakLabel, streakOf } from '../../lib/streak'
import type { PlannedDay } from '../../lib/progression'
import type { DateKey } from '../../types'
import { aboutTime, continueWith, dayStats, goingUp } from './day'
import { More } from './More'
import { OtherWorkout, useDoToday } from './OtherWorkout'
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
  const { catalog, logFor, workouts } = useApp()
  const { possible } = useDoToday(onChosen)
  const { sets, setsDone, exercises, exercisesDone } = useStats(day)
  const next = continueWith(day, logFor(day.date))

  return (
    <>
      {!next ? <Finished day={day} />
        : !setsDone ? <Planned day={day}><Link className={`primary ${css.big}`} to={`/lift/${day.date}/${next.exerciseId}`}>Start workout</Link></Planned>
        : (
          <>
            <div className={css.progress}>
              <p><b>{setsDone} of {sets} sets done</b><span className="muted">{aboutTime(sets - setsDone, exercises - exercisesDone)} left</span></p>
              <div className="meter" aria-hidden="true"><i style={{ width: `${(setsDone / sets) * 100}%` }} /></div>
            </div>
            <Link className={`primary ${css.big}`} to={`/lift/${day.date}/${next.exerciseId}`}>Continue: {catalog.get(next.exerciseId)?.name ?? 'Unknown exercise'}</Link>
          </>
        )}
      {workouts.some(possible) && (
        <More key={day.workoutId} title={!next ? 'Do more today' : setsDone ? 'Add another workout to today' : 'Do another workout today'}>
          <p className="muted">
            {setsDone ? 'The exercises are added to today, and the sets you finished stay.' : `This replaces ${day.name}, only for today.`} Your weekly plan does not change.
          </p>
          <OtherWorkout onChosen={onChosen} />
        </More>
      )}
    </>
  )
}

function Totals({ day }: { day: PlannedDay }) {
  const { sets, setsDone, lifted, exercises, exercisesDone } = useStats(day)
  const of = (done: number, all: number) => (done === all ? String(all) : `${done} of ${all}`)
  return (
    <ul className={css.totals}>
      <li><b className="num">{of(setsDone, sets)}</b> {sets === 1 ? 'set' : 'sets'} done</li>
      <li><b className="num">{of(exercisesDone, exercises)}</b> {exercises === 1 ? 'exercise' : 'exercises'}</li>
      {lifted > 0 && <li><b className="num">{kg(lifted)}</b> kg lifted</li>}
    </ul>
  )
}

function Finished({ day }: { day: PlannedDay }) {
  const { plan, catalog, today, logs } = useApp()
  const { current, countedOn } = streakOf(logs, today)
  const ups = goingUp(plan, day)
  const again = day.exercises.some((e) => plan.upcoming(e.exerciseId).some((p) => p.date > day.date))
  return (
    <>
      <p className={`accent ${css.done}`}><Icon name="check" />Workout finished</p>
      <Totals day={day} />
      <p><b>{streakLabel(current)}</b><span className={`muted ${css.streak}`}>{countedOn === today ? 'This workout made the week count.' : 'This week already counted.'}</span></p>
      {ups.length > 0 ? (
        <div>
          <h3>Going up next time</h3>
          <ul className={css.ups}>
            {ups.map((u) => (
              <li key={u.exerciseId}>
                <span>{catalog.get(u.exerciseId)?.name ?? 'Unknown exercise'}<span className="muted small">{relativeDate(u.date, today)}</span></span>
                <b className="num">{weightLabel(u.weight)}</b>
                <span className="accent num">+{kg(u.increase)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : again && <p className="muted">Your weights stay the same next time.</p>}
      <NextWorkout from={day.date} />
    </>
  )
}

function Past({ day }: { day: PlannedDay }) {
  const { setsDone } = useStats(day)
  if (!setsDone) return <p className="muted">No sets were ticked off on this day.</p>
  return (
    <>
      <p className={`${day.done ? 'accent' : 'muted'} ${css.done}`}>{day.done && <Icon name="check" />}{day.done ? 'Workout finished' : 'Partly finished'}</p>
      <Totals day={day} />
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
  if (date < today) return <p className="muted">There is no workout on this day.</p>
  return (
    <>
      {!planned && <p className="muted">Choose your training days in Plan your week below.</p>}
      <NextWorkout from={date} />
      {date === today && workouts.some((w) => w.items.length) && (
        <div>
          <h3>{planned ? 'Train anyway' : 'Train today'}</h3>
          <p className="muted">Choose a workout, only for today.</p>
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
