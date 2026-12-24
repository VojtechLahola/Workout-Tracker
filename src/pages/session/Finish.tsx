import type { Ref } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import { relativeDate } from '../../lib/dates'
import { kg, weightLabel } from '../../lib/format'
import type { PlannedDay } from '../../lib/progression'
import { nextChanges } from '../schedule/day'
import css from './Session.module.css'
import type { SessionSummary } from './summary'

/** What the workout of today came to, once every set is done. */
export function Finish({ day, summary, ref }: { day: PlannedDay; summary: SessionSummary; ref: Ref<HTMLDivElement> }) {
  const { plan, catalog, today } = useApp()
  const { minutes, setsDone, lifted, records } = summary
  const nameOf = (id: string) => catalog.get(id)?.name ?? 'Unknown exercise'
  const kindOf = (id: string, kind: 'weight' | 'oneRepMax' | 'reps') =>
    kind === 'weight' ? 'heaviest weight' : kind === 'oneRepMax' ? 'strongest set' : catalog.get(id)?.unit === 'seconds' ? 'longest hold' : 'most reps'
  const { up: ups, down, any: again } = nextChanges(plan, day)
  return (
    <section ref={ref} tabIndex={-1} className={`card stack ${css.finish}`} aria-label="Workout finished">
      <h2><Icon name="check" />Workout finished</h2>
      <ul className={css.totals}>
        {minutes !== undefined && <li><b className="num">{minutes}</b> {minutes === 1 ? 'minute' : 'minutes'}</li>}
        <li><b className="num">{setsDone}</b> {setsDone === 1 ? 'set' : 'sets'}</li>
        {lifted > 0 && <li><b className="num">{kg(lifted)}</b> kg lifted</li>}
      </ul>
      {records.length > 0 && (
        <div>
          <h3>{records.length === 1 ? 'New record' : `New records in ${records.length} exercises`}</h3>
          <ul className={css.plain}>
            {records.map((r) => <li key={r.exerciseId}><span>{nameOf(r.exerciseId)}<span className="muted small">{r.kinds.map((k) => kindOf(r.exerciseId, k)).join(', ').replace(/^./, (c) => c.toUpperCase())}</span></span></li>)}
          </ul>
        </div>
      )}
      {ups.length > 0 ? (
        <div>
          <h3>Going up next time</h3>
          <ul className={css.plain}>
            {ups.map((u) => (
              <li key={u.exerciseId}>
                <span>{nameOf(u.exerciseId)}<span className="muted small">{relativeDate(u.date, today).replace(/^./, (c) => c.toUpperCase())}, <span className={`accent num ${css.up}`}>{kg(u.increase)} kg more</span></span></span>
                <b className="num">{weightLabel(u.weight)}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : again && !down.length && <p className="muted">Your weights stay the same next time.</p>}
      {down.length > 0 && <p className="muted">A little lighter next time: {down.map((d) => `${nameOf(d.exerciseId)}, ${weightLabel(d.weight)}`).join('. ')}.</p>}
      <div><Link className="primary" to={`/schedule/${day.date}`}>Back to the schedule</Link></div>
    </section>
  )
}
