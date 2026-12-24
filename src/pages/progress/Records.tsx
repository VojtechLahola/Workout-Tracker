import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Back } from '../../components/Back'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import { kg } from '../../lib/format'
import { PickRow } from './PickRow'
import { dayLabel } from './lifts'
import { recordRows, type RecordRow } from './recordRows'
import { amount } from './setLists'
import styles from './Progress.module.css'

/** With more exercises than this, there is a search field. */
const LONG = 8

function useRecords() {
  const { logs, catalog, today } = useApp()
  return useMemo(() => recordRows(logs, catalog, today), [logs, catalog, today])
}

/** The best of every exercise. */
export default function Records() {
  const [sort, setSort] = useState<'date' | 'name'>('date')
  const [text, setText] = useState('')
  const all = useRecords()
  const rows = all.filter((r) => r.name.toLowerCase().includes(text.trim().toLowerCase()))
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <section className="head">
        <Back to="/progress">Progress</Back>
        <h1>Your records</h1>
        {all.length > 0 && <p className="muted">Your best of every exercise. The one-rep max is the most you could probably lift once, worked out from your sets of up to 12 reps.</p>}
      </section>
      {!all.length && (
        <section className="card stack">
          <h2>No records yet</h2>
          <p className="muted">Finish a set and your best weight for that exercise appears here.</p>
          <div><Link className="primary" to="/schedule">Go to your schedule</Link></div>
        </section>
      )}
      {all.length > 1 && (
        <div className={styles.sort}>
          {all.length > LONG && (
            <label className={`field ${styles.search}`}>
              Search exercises
              <input type="search" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
          )}
          <div className="row" role="group" aria-label="Order">
            <button className="chip" aria-pressed={sort === 'date'} onClick={() => setSort('date')}>Newest first</button>
            <button className="chip" aria-pressed={sort === 'name'} onClick={() => setSort('name')}>By name</button>
          </div>
        </div>
      )}
      {rows.length > 0 && <ul className="rows">{rows.map((r) => <Row key={r.id} row={r} />)}</ul>}
      <p role="status" className="muted" hidden={!text}>{rows.length ? '' : 'No exercise with that name.'}</p>
    </>
  )
}

/** The newest records, with a way to all of them. Nothing before the first lift. */
export function LatestRecords() {
  const rows = useRecords()
  if (!rows.length) return null
  return (
    <section className={styles.latest}>
      <div className={styles.latestHead}>
        <h2>Latest records</h2>
        <Link className="link" to="/progress/records">See all records<Icon name="right" /></Link>
      </div>
      <ul className="rows">{rows.slice(0, 3).map((r) => <Row key={r.id} row={r} />)}</ul>
    </section>
  )
}

function Row({ row: { id, name, weight, oneRepMax, reps } }: { row: RecordRow }) {
  const { catalog, today } = useApp()
  const unit = catalog.get(id)?.unit
  const day = (date: string) => dayLabel(date, today)
  return (
    <PickRow to={`/progress/${id}`} picture={id} name={name}
      detail={weight ? `${amount(weight.reps, unit)}, ${day(weight.date)}` : `Best set, ${day(reps!.date)}`}
      more={oneRepMax && `One-rep max about ${kg(Math.round(oneRepMax.value))} kg${oneRepMax.date === weight?.date ? '' : `, ${day(oneRepMax.date)}`}`}
      value={weight ? `${kg(weight.value)} kg` : amount(reps!.value, unit)} />
  )
}
