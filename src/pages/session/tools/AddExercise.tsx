import { useDeferredValue, useState } from 'react'
import { useParams } from 'react-router'
import { useApp } from '../../../data/app'
import { MAX_ITEMS, addItem } from '../../../lib/logEdit'
import type { Exercise, Muscle, WorkoutLog } from '../../../types'
import { searchExercises } from '../../build/search'
import { newItem } from './change'
import { Dialog } from './Dialog'
import { ExerciseList } from './ExerciseList'
import css from './Tools.module.css'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body']

/** Adds an exercise at the end of one day. */
export function AddExercise({ log, update }: { log: WorkoutLog | undefined; update: (change: (log: WorkoutLog) => WorkoutLog) => void }) {
  const { plan, today } = useApp()
  const { date = today } = useParams()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: true } | null>(null)
  // Nothing is logged yet at the start of a workout. Then the plan knows what is in it.
  const items = log?.items ?? plan.days.get(date)?.exercises ?? []
  const add = (exercise: Exercise) => {
    let added = false
    update((l) => {
      const next = addItem(l, newItem(exercise))
      added = next !== l
      return next
    })
    setMessage(added ? { text: `${exercise.name} is now the last exercise.` } : { text: `${exercise.name} could not be added to this day.`, bad: true })
    setOpen(false)
  }
  return (
    <div className={css.add}>
      {items.length >= MAX_ITEMS
        ? <p className="muted">A workout can have {MAX_ITEMS} exercises at most.</p>
        : <button className="secondary" onClick={() => { setMessage(null); setOpen(true) }}>Add an exercise</button>}
      {/* Always there, so that screen readers read out what changes in it. */}
      <p role="status" className="muted small">{message && !message.bad ? message.text : ''}</p>
      {message?.bad && <p className="error" role="alert">{message.text}</p>}
      {open && <Picker taken={new Set(items.map((i) => i.exerciseId))} onPick={add} onClose={() => setOpen(false)} />}
    </div>
  )
}

function Picker({ taken, onPick, onClose }: { taken: ReadonlySet<string>; onPick: (exercise: Exercise) => void; onClose: () => void }) {
  const { exercises } = useApp()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  // The field updates first and the list follows, so typing stays quick.
  const search = useDeferredValue(query)
  const matching = searchExercises(exercises, search)
  const found = matching.filter((e) => !muscle || e.muscle === muscle)
  return (
    <Dialog title="Add an exercise" onClose={onClose} tall>
      <p className="muted">Only for this day. Your saved workout stays the same.</p>
      <SearchField label="Find an exercise" value={query} onChange={setQuery} />
      <div className={css.chips} role="group" aria-label="Muscle">
        {MUSCLES.map((m) => <button key={m} className="chip" aria-pressed={m === muscle} onClick={() => setMuscle(m === muscle ? null : m)}>{m}</button>)}
      </div>
      {found.length > 0
        ? <ExerciseList key={`${search}/${muscle}`} exercises={found} action="Add" taken={taken} onPick={onPick} />
        : <Nothing query={search} where={muscle} onClear={matching.length && muscle ? () => setMuscle(null) : undefined} />}
    </Dialog>
  )
}

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      {label}
      <input type="search" autoComplete="off" enterKeyHint="search" placeholder="Row, curl, machine" value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          // Escape empties the field first, and closes the window the next time.
          if (e.key === 'Escape' && value) { e.preventDefault(); onChange('') }
        }} />
    </label>
  )
}

export function Nothing({ query, where, onClear }: { query: string; where?: Muscle | null; onClear?: (() => void) | undefined }) {
  return (
    <div role="status">
      <p>No exercise fits "{query.trim()}"{where && ` in ${where.toLowerCase()}`}. {!onClear && 'Try a shorter word.'}</p>
      {onClear && <button className="link" onClick={onClear}>Search in all muscles</button>}
    </div>
  )
}
