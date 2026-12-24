import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { useApp } from '../data/app'
import { WEEKDAYS, relativeDate } from '../lib/dates'
import { plural } from '../lib/format'
import { countSupersets } from './build/order'
import type { Workout } from '../types'
import { ReadyMade } from './workouts/ReadyMade'
import { ShareDialog } from './workouts/ShareDialog'
import { musclesLabel, startFromCopy } from './workouts/templates'
import css from './Workouts.module.css'

export default function Workouts() {
  const { workouts } = useApp()
  if (!workouts.length) {
    return (
      <>
        <div className="head">
          <h1>Your workouts</h1>
          <p className="muted">Nothing here yet. Whatever you choose, your schedule then shows how much to lift each time.</p>
        </div>
        <section className={`card ${css.own}`}>
          <div className="grow">
            <h2>Follow a program</h2>
            <p className="muted">A whole week of workouts for the gym or at home, for 2 to 6 days. Choose your days and start.</p>
          </div>
          <Link className="primary" to="/programs">See the programs</Link>
        </section>
        <section className={css.ready}>
          <h2>Or start with one workout</h2>
          <p className="muted">Take a ready-made one and change what you like.</p>
          <ReadyMade />
        </section>
        <section className={`card ${css.own}`}>
          <div className="grow">
            <h2>Or build your own</h2>
            <p className="muted">Choose every exercise yourself, by its picture.</p>
          </div>
          <Link className="secondary" to="/build">Build a workout</Link>
        </section>
      </>
    )
  }
  return (
    <>
      <section className="row wrap">
        <h1 className="grow">Your workouts</h1>
        <Link className="primary" to="/build">New workout</Link>
      </section>
      <section className={css.cards}>{workouts.map((w) => <WorkoutCard key={w.id} workout={w} />)}</section>
      <section className={css.ready}>
        <h2>Ready-made workouts</h2>
        <p className="muted">Use one as a start for your next workout. For a whole week at once, <Link className={css.programs} to="/programs">see the programs</Link>.</p>
        <ReadyMade />
      </section>
    </>
  )
}

const SHOWN = 4

function WorkoutCard({ workout }: { workout: Workout }) {
  const { catalog, plan, settings, today } = useApp()
  const [sharing, setSharing] = useState(false)
  const { id, name, items } = workout
  const next = plan.nextDay(id)
  const days = WEEKDAYS.filter((_, i) => settings.week[i] === id)
  const known = items.filter((i) => catalog.has(i.exerciseId)).map((i) => i.exerciseId)
  const pairs = countSupersets(items)
  const [first, second] = known
  // "and 1 more" takes as much room as the exercise itself, so that one is simply shown.
  const shown = items.length > SHOWN + 1 ? items.slice(0, SHOWN) : items
  return (
    <article className={`card ${css.workout}`}>
      <div className={css.pictures}>
        {first && <Picture id={first} />}
        {second && <Picture id={second} />}
        {/* A single exercise fills the second place with its other pose. */}
        {first && !second && catalog.get(first)?.poses === 2 && <Picture id={first} pose="start" />}
      </div>
      <div>
        <h2>{name}</h2>
        <p className="muted">{musclesLabel(items, catalog) || plural(items.length, 'exercise')}{pairs > 0 && `. ${plural(pairs, 'superset')}`}</p>
      </div>
      <ul className={css.exercises}>
        {shown.map((i) => <li key={i.exerciseId}>{catalog.get(i.exerciseId)?.name ?? 'Unknown exercise'}</li>)}
        {shown.length < items.length && <li className="muted">and {items.length - shown.length} more</li>}
      </ul>
      <div className={css.when}>
        <div className={css.week} role="img" aria-label={days.length ? `Every ${days.join(', ')}` : 'Not planned on any day'}>
          {WEEKDAYS.map((day, i) => <span key={day} className={settings.week[i] === id ? css.on : undefined}>{day.slice(0, 3)}</span>)}
        </div>
        {next
          ? <Link className={css.next} to={`/schedule/${next.date}`}><span className="grow">Next: <b>{relativeDate(next.date, today)}</b></span><Icon name="right" /></Link>
          : <p className={`muted ${css.next}`}>{days.length ? 'No next day yet' : 'Not planned on any day yet'}</p>}
        <div className={css.actions}>
          <Link className="secondary" to={`/build/${id}`} aria-label={days.length ? `Edit ${name}` : `Choose days for ${name}`}>{days.length ? 'Edit' : 'Choose days'}</Link>
          <Link className="secondary" to="/build" state={{ start: startFromCopy(workout) }} aria-label={`Make a copy of ${name}`}>Make a copy</Link>
          <button className="secondary" aria-haspopup="dialog" aria-label={`Share ${name}`} onClick={() => setSharing(true)}>Share</button>
        </div>
      </div>
      {sharing && <ShareDialog workout={workout} onClose={() => setSharing(false)} />}
    </article>
  )
}
