import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { emptyLog } from '../../lib/progression'
import type { DateKey, Exercise } from '../../types'
import { searchExercises } from '../build/search'
import { freestyle } from './day'
import css from './Freestyle.module.css'

/** Starts a workout that is not planned: choose the first exercise, and add the rest on the workout screen. */
export function Freestyle({ date }: { date: DateKey }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={css.start}>
      <button className="secondary" onClick={() => setOpen(true)}>Freestyle workout</button>
      <p className="muted small">Start with one exercise and add more as you go.</p>
      {open && <FirstExercise date={date} onClose={() => setOpen(false)} />}
    </div>
  )
}

const PAGE = 20

function FirstExercise({ date, onClose }: { date: DateKey; onClose: () => void }) {
  const { uid, backend, exercises } = useApp()
  const { run, busy, error } = useAction()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const search = useDeferredValue(query)
  const found = useMemo(() => searchExercises(exercises, search), [exercises, search])

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  const choose = async (exercise: Exercise) => {
    if (await run(() => backend.saveLog(uid, emptyLog(date, freestyle(exercise))))) void navigate(`/workout/${date}`)
  }
  return (
    <dialog ref={dialog} className={css.dialog} aria-labelledby={titleId} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className={css.content}>
        <div className={css.top}>
          <div className="row">
            <h2 id={titleId} className="grow">Choose the first exercise</h2>
            <button className="square" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
          </div>
          <label className="field">
            Find an exercise
            <input type="search" autoComplete="off" enterKeyHint="search" placeholder="Bench press" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE) }} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <p role="status" className={found.length ? css.quiet : 'muted'}>{found.length ? '' : `No exercise fits "${search.trim()}".`}</p>
        <ul className={css.list}>
          {found.slice(0, limit).map((e) => (
            <li key={e.id}>
              <button disabled={busy} onClick={() => void choose(e)}>
                <Picture id={e.id} />
                <span><b>{e.name}</b><span className="muted small">{e.muscle}</span></span>
              </button>
            </li>
          ))}
        </ul>
        {found.length > limit && <button className="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
      </div>
    </dialog>
  )
}
