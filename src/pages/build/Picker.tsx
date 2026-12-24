import { memo, useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react'
import { Picture } from '../../components/Picture'
import { plural } from '../../lib/format'
import type { Exercise, Muscle, WorkoutItem } from '../../types'
import css from '../Build.module.css'
import { EQUIPMENT, equipmentGroup, type Equipment } from './equipment'
import { OwnDialog } from './OwnDialog'
import { MUSCLES } from './ownExercise'
import { searchExercises } from './search'

const PAGE = 24

/** Search, filters and the grid of pictures. Memoized: typing a name in the panel does not touch it. */
export const Picker = memo(function Picker({ exercises, items, onToggle, onAdd, onUnitChange }: {
  exercises: Exercise[]
  items: WorkoutItem[]
  onToggle: (exercise: Exercise) => void
  /** Adds one that the user just made. */
  onAdd: (exercise: Exercise) => void
  onUnitChange: (exercise: Exercise) => void
}) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [equipment, setEquipment] = useState<Equipment | null>(null)
  const [ownOnly, setOwnOnly] = useState(false)
  /** The dialog for a new exercise, or for one to change. */
  const [dialog, setDialog] = useState<{ exercise?: Exercise } | null>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const [limit, setLimit] = useState(PAGE)
  // The field updates first and the grid follows, so typing stays quick.
  const search = useDeferredValue(query)
  const matching = useMemo(() => searchExercises(exercises, search), [exercises, search])
  const hasOwn = exercises.some((e) => e.own)
  // Removing the last own exercise also takes the filter away.
  const own = ownOnly && hasOwn
  const found = useMemo(
    () => matching.filter((e) => (!own || e.own) && (!muscle || e.muscle === muscle) && (!equipment || equipmentGroup(e.equipment) === equipment)),
    [matching, own, muscle, equipment],
  )
  const picked = new Set(items.map((i) => i.exerciseId))
  const filtered = own || !!muscle || !!equipment
  const clearFilters = () => { setOwnOnly(false); setMuscle(null); setEquipment(null); setLimit(PAGE) }

  /** Shows everything again, with the new exercise at the top. */
  const add = (exercise: Exercise) => {
    onAdd(exercise)
    setQuery('')
    clearFilters()
  }

  return (
    <>
      <label className="field">
        Find an exercise
        <input
          type="search" autoComplete="off" enterKeyHint="search" placeholder="Bench press" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE) }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        />
      </label>
      <div className={css.filters}>
        <Chips label="Muscle" options={MUSCLES} value={muscle} onChange={(m) => { setMuscle(m); setLimit(PAGE) }}>
          {hasOwn && <button aria-pressed={own} onClick={() => { setOwnOnly(!own); setLimit(PAGE) }}>Your own</button>}
        </Chips>
        <Chips label="Equipment" options={EQUIPMENT} value={equipment} onChange={(e) => { setEquipment(e); setLimit(PAGE) }} />
      </div>
      <div className={css.count}>
        <p ref={status} tabIndex={-1} className="muted" role="status">{found.length ? plural(found.length, 'exercise') : 'Nothing found'}</p>
        {filtered && <button className="link" onClick={clearFilters}>Clear filters</button>}
        {found.length > 0 && <button className={`link ${css.make}`} aria-haspopup="dialog" aria-label="Make your own exercise" onClick={() => setDialog({})}>Make your own{!filtered && ' exercise'}</button>}
      </div>
      {found.length ? (
        <div className={css.pictures}>
          {found.slice(0, limit).map((e) => <Card key={e.id} exercise={e} picked={picked.has(e.id)} onToggle={onToggle} onEdit={setDialog} />)}
        </div>
      ) : (
        <div className={css.nothing}>
          <p>No exercise fits {[search.trim() && `"${search.trim()}"`, own && 'your own', muscle, equipment].filter(Boolean).join(', ')}.</p>
          {filtered && matching.length > 0
            ? <button className="secondary" onClick={clearFilters}>{search.trim() ? `Search in all exercises (${matching.length} found)` : 'Clear filters'}</button>
            : <button className="secondary" onClick={() => { setQuery(''); clearFilters() }}>Show all exercises</button>}
          <button className="secondary" aria-haspopup="dialog" onClick={() => setDialog({})}>Make your own exercise</button>
        </div>
      )}
      {found.length > limit && <button className="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
      {dialog && (
        <OwnDialog
          exercise={dialog.exercise} name={query} onAdd={add} onUnitChange={onUnitChange}
          onClose={() => { setDialog(null); if (document.activeElement === document.body) status.current?.focus() }}
        />
      )}
    </>
  )
})

/** One choice or none: pressing the chosen one again turns it off. */
function Chips<T extends string>({ label, options, value, onChange, children }: {
  label: string
  options: readonly T[]
  value: T | null
  onChange: (value: T | null) => void
  /** Another chip, before the others. */
  children?: ReactNode
}) {
  return (
    <div className={css.chips} role="group" aria-label={label}>
      {children}
      {options.map((o) => <button key={o} aria-pressed={o === value} onClick={() => onChange(o === value ? null : o)}>{o}</button>)}
    </div>
  )
}

const shortEquipment = (equipment: string) => {
  const group = equipmentGroup(equipment)
  if (group === 'Machine or cable') return equipment === 'cable' ? 'cable' : 'machine'
  return group === 'Other' ? 'other equipment' : group.toLowerCase()
}

const Card = memo(function Card({ exercise, picked, onToggle, onEdit }: { exercise: Exercise; picked: boolean; onToggle: (exercise: Exercise) => void; onEdit: (what: { exercise: Exercise }) => void }) {
  const card = (
    <button className={css.exercise} aria-pressed={picked} onClick={() => onToggle(exercise)}>
      <Picture id={exercise.id} />
      <b>{exercise.name}</b>
      <span>{picked ? 'Added' : `${exercise.muscle}, ${shortEquipment(exercise.equipment)}`}</span>
    </button>
  )
  if (!exercise.own) return card
  return (
    <div className={css.own}>
      {card}
      <button className={css.edit} aria-haspopup="dialog" aria-label={`Edit ${exercise.name}`} onClick={() => onEdit({ exercise })}>Edit</button>
    </div>
  )
})
