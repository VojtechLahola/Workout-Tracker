import { FREESTYLE } from '../schedule/day'
import { Link } from 'react-router'
import { Back } from '../../components/Back'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { longDate, relativeDate } from '../../lib/dates'
import { plural } from '../../lib/format'
import { emptyLog } from '../../lib/progression'
import type { DateKey, Workout } from '../../types'
import css from './Session.module.css'

/** A day without a workout. Today or on a past day one can be chosen, or put together on the spot. */
export function ChooseWorkout({ date }: { date: DateKey }) {
  const { backend, uid, today, workouts, plan } = useApp()
  const save = useAction()
  const usable = workouts.filter((w) => w.items.length)
  const start = (workout: Pick<Workout, 'id' | 'name' | 'items'>) => void save.run(() => backend.saveLog(uid, emptyLog(date, workout)))
  const next = plan.nextDay(undefined, date)
  return (
    <>
      <div className="head">
        <Back to={`/schedule/${date}`}>Schedule</Back>
        <h1>{date < today ? 'Nothing logged' : date === today ? 'No workout today' : 'Nothing planned'}</h1>
        <p className="muted">{date === today ? `Today, ${longDate(date)}` : longDate(date)}</p>
      </div>
      {date > today ? (
        <section className="card stack">
          <p>There is no workout on this day. You choose your training days in your weekly plan.</p>
          <div className="row wrap">
            <Link className="primary" to="/schedule">Go to your schedule</Link>
            {next && <Link className="secondary" to={`/workout/${next.date}`}>See the next one, {relativeDate(next.date, today)}</Link>}
          </div>
        </section>
      ) : (
        <section className={`card ${css.finish}`}>
          <h2>{date === today ? 'Train anyway' : 'Did you train on this day?'}</h2>
          <p className="muted">{date === today ? 'Choose a workout, only for today. Your weekly plan does not change.' : 'Choose the workout you did, then fill in the sets.'}</p>
          <ul className={css.choices}>
            {usable.map((w) => (
              <li key={w.id}>
                <button disabled={save.busy} onClick={() => start(w)}>
                  <Picture id={w.items[0]!.exerciseId} />
                  <span><b>{w.name}</b><span className="muted small">{plural(w.items.length, 'exercise')}</span></span>
                  <Icon name="right" />
                </button>
              </li>
            ))}
          </ul>
          <button className={usable.length ? 'link' : 'primary'} disabled={save.busy} onClick={() => start({ id: FREESTYLE, name: 'Freestyle workout', items: [] })}>
            {usable.length ? 'Start without a plan and add exercises as you go' : 'Add exercises as you go'}
          </button>
          {!usable.length && <p className="muted small">Or <Link className="link" to="/workouts">make a workout first</Link></p>}
          {save.error && <p className="error" role="alert">{save.error}</p>}
        </section>
      )}
    </>
  )
}
