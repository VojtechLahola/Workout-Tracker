import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { longDate, shortDate } from '../../lib/dates'
import { kg, setsLabel, weightLabel } from '../../lib/format'
import { WINS_TO_INCREASE, type PlannedExercise } from '../../lib/progression'
import type { Exercise, Workout } from '../../types'
import { weightOn, weightReason } from '../schedule/reason'
import type { ComingLift } from './lifts'
import styles from './NextLift.module.css'

/** What to lift next, readable in one glance. */
export function NextLift({ id, lift, soonest, home }: {
  id: string
  lift: ComingLift | undefined
  /** The first coming lift in any workout, which can be before `lift`. */
  soonest: ComingLift | undefined
  home: Workout | undefined
}) {
  const app = useApp()
  const { catalog, today } = app
  if (!lift) {
    return (
      <section className={`card ${styles.hero}`}>
        <Picture id={id} />
        <div className={styles.facts}>
          <h2>No day planned</h2>
          <p className="muted">{home ? `${home.name} has no days yet. Choose its days to see what to lift.` : 'This exercise is not in any of your workouts. Add it to one to see what to lift.'}</p>
        </div>
        <div className={styles.act}>
          <Link className="secondary" to={home ? `/build/${home.id}` : '/workouts'}>{home ? 'Choose days' : 'Go to workouts'}</Link>
        </div>
      </section>
    )
  }
  const { day, item } = lift
  const isToday = day.date === today
  const exercise = catalog.get(id)
  const known = weightOn(app, item, undefined) !== null
  // Body weight stays the same until weight is added, so there is nothing to count.
  const counts = exercise && known && (exercise.weighted || item.weight > 0)
  return (
    <section className={`card ${styles.hero}`}>
      <Picture id={id} />
      <div className={styles.facts}>
        <h2>{isToday ? 'Today' : longDate(day.date)}</h2>
        <p className="muted">{day.name}</p>
        <p className={`num ${styles.weight} ${known && item.weight ? '' : styles.words}`}>{known ? weightLabel(item.weight) : 'No weight yet'}</p>
        <p>
          {setsLabel(item.sets, item.reps, exercise?.unit)}
          {known && item.increase > 0 && <>, <span className="accent">up {kg(item.increase)} kg</span></>}
          {item.lowered && <>, {kg(item.lowered.by)} kg less</>}
        </p>
        {!known && <p className="muted">Choose your first weight when you start.</p>}
      </div>
      <div className={styles.act}>
        {soonest && soonest.day.date !== day.date
          ? <p className="muted">You do it before that too: {weightLabel(soonest.item.weight).toLowerCase()} on {shortDate(soonest.day.date)} in {soonest.day.name}.</p>
          : counts && <Wins item={item} exercise={exercise} />}
        <Link className={isToday ? 'primary' : 'secondary'} to={`/lift/${day.date}/${id}`}>{isToday ? 'Start this exercise' : 'Open this day'}</Link>
      </div>
    </section>
  )
}

/** How many of the three successful workouts at this weight are done. After a step down it says why, and counts from zero. */
function Wins({ item, exercise }: { item: PlannedExercise; exercise: Exercise }) {
  const { wins, weight } = item
  const left = WINS_TO_INCREASE - wins
  const goal = exercise.unit === 'seconds' ? 'Hold every set for the full time' : 'Finish every rep'
  return (
    <div className={styles.wins}>
      <div aria-hidden="true">{Array.from({ length: WINS_TO_INCREASE }, (_, i) => <i key={i} className={i < wins ? styles.won : ''} />)}</div>
      {item.lowered ? <p className="muted">{weightReason(item, exercise, { first: false, certain: true })}</p> : (
        <p>
          <b>{wins} of {WINS_TO_INCREASE} done at this weight.</b>{' '}
          <span className="muted">{goal} {left === 1 ? 'this time' : `in ${left} ${wins ? 'more ' : ''}workouts in a row`} to go up to {kg(weight + exercise.step)} kg.</span>
        </p>
      )}
    </div>
  )
}

/** The days after the next lift. Days with a heavier weight stand out. */
export function ComingDays({ id, lifts }: { id: string; lifts: ComingLift[] }) {
  const { catalog, today } = useApp()
  const unit = catalog.get(id)?.unit === 'seconds' ? 'sec' : 'reps'
  return (
    <section>
      <h2 className={styles.title}>Coming days</h2>
      <ul className={styles.days}>
        {lifts.map(({ day, item }) => (
          <li key={day.date}>
            <Link className={item.increase ? styles.up : item.weight ? styles.same : ''} to={`/lift/${day.date}/${id}`}>
              <span className={styles.date}>{day.date === today ? 'Today' : shortDate(day.date)}</span>
              <span className={styles.name}>{day.name}</span>
              <b className="num">{item.weight ? `${kg(item.weight)} kg` : `${item.reps} ${unit}`}</b>
              {item.increase
                ? <span className={styles.change}><Icon name="up" />Up {kg(item.increase)} kg</span>
                : item.lowered ? <span className={styles.change}><Icon name="down" />{kg(item.lowered.by)} kg less</span>
                : <span className={styles.change}>{item.weight ? 'Same' : 'Body weight'}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
