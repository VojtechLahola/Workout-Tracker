import { Link } from 'react-router'
import { Back } from '../../components/Back'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { longDate } from '../../lib/dates'
import { kg, setsLabel } from '../../lib/format'
import { supersets } from '../../lib/logEdit'
import type { PlannedDay } from '../../lib/progression'
import { weightOn } from '../schedule/reason'
import css from './Session.module.css'

/** A coming workout, only to look at. */
export function Preview({ day }: { day: PlannedDay }) {
  const app = useApp()
  return (
    <>
      <div className="head">
        <Back to={`/schedule/${day.date}`}>Schedule</Back>
        <h1>{day.name}</h1>
        <p className="muted">{longDate(day.date)}</p>
        <p>This is what is planned. You can tick off sets on the day itself. The weights can still change with the workouts before it.</p>
      </div>
      <div className={css.list}>
        {supersets(day.exercises).map((group) => (
          <section key={group[0]!.exerciseId} className={`card ${css.group}`} aria-label={group.length > 1 ? 'Superset' : undefined}>
            {group.length > 1 && <p className={css.label}><b>Superset</b></p>}
            {group.map((e) => {
              const exercise = app.catalog.get(e.exerciseId)
              const weight = weightOn(app, e, undefined)
              return (
                <div key={e.exerciseId} className={css.coming}>
                  <Picture id={e.exerciseId} />
                  <div>
                    <h2><Link to={`/lift/${day.date}/${e.exerciseId}`}>{exercise?.name ?? 'Unknown exercise'}</Link></h2>
                    <p className="muted small">{setsLabel(e.sets, e.reps, exercise?.unit)}</p>
                  </div>
                  {weight ? <strong className="num">{kg(weight)} <small>kg</small></strong> : <span className="muted small">{weight === null ? 'No weight yet' : 'Body weight'}</span>}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}
