import { memo, useDeferredValue, useMemo, useState } from 'react'
import { Picture } from '../../components/Picture'
import { plural } from '../../lib/format'
import type { Exercise, Muscle, WorkoutItem } from '../../types'
import css from '../Build.module.css'
import { EQUIPMENT, equipmentGroup, type Equipment } from './equipment'
import { searchExercises } from './search'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body']
const PAGE = 24

/** Search, filters and the grid of pictures. Memoized: typing a name in the panel does not touch it. */
export const Picker = memo(function Picker({ exercises, items, onToggle }: { exercises: Exercise[]; items: WorkoutItem[]; onToggle: (exercise: Exercise) => void }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [equipment, setEquipment] = useState<Equipment | null>(null)
  const [limit, setLimit] = useState(PAGE)
  // The field updates first and the grid follows, so typing stays quick.
  const search = useDeferredValue(query)
  const matching = useMemo(() => searchExercises(exercises, search), [exercises, search])
  const found = useMemo(
    () => matching.filter((e) => (!muscle || e.muscle === muscle) && (!equipment || equipmentGroup(e.equipment) === equipment)),
    [matching, muscle, equipment],
  )
  const picked = new Set(items.map((i) => i.exerciseId))
  const filtered = !!muscle || !!equipment
  const clearFilters = () => { setMuscle(null); setEquipment(null); setLimit(PAGE) }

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
        <Chips label="Muscle" options={MUSCLES} value={muscle} onChange={(m) => { setMuscle(m); setLimit(PAGE) }} />
        <Chips label="Equipment" options={EQUIPMENT} value={equipment} onChange={(e) => { setEquipment(e); setLimit(PAGE) }} />
      </div>
      <div className={css.count}>
        <p className="muted" role="status">{found.length ? plural(found.length, 'exercise') : 'Nothing found'}</p>
        {filtered && <button className="link" onClick={clearFilters}>Clear filters</button>}
      </div>
      {found.length ? (
        <div className={css.pictures}>
          {found.slice(0, limit).map((e) => <Card key={e.id} exercise={e} picked={picked.has(e.id)} onToggle={onToggle} />)}
        </div>
      ) : (
        <div className={css.nothing}>
          <p>No exercise fits {[search.trim() && `"${search.trim()}"`, muscle, equipment].filter(Boolean).join(', ')}.</p>
          {filtered && matching.length > 0
            ? <button className="secondary" onClick={clearFilters}>{search.trim() ? `Search in all exercises (${matching.length} found)` : 'Clear filters'}</button>
            : <button className="secondary" onClick={() => { setQuery(''); clearFilters() }}>Show all exercises</button>}
        </div>
      )}
      {found.length > limit && <button className="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </>
  )
})

/** One choice or none: pressing the chosen one again turns it off. */
function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <div className={css.chips} role="group" aria-label={label}>
      {options.map((o) => <button key={o} aria-pressed={o === value} onClick={() => onChange(o === value ? null : o)}>{o}</button>)}
    </div>
  )
}

const shortEquipment = (equipment: string) => {
  const group = equipmentGroup(equipment)
  if (group === 'Machine or cable') return equipment === 'cable' ? 'cable' : 'machine'
  return group === 'Other' ? 'other equipment' : group.toLowerCase()
}

const Card = memo(function Card({ exercise, picked, onToggle }: { exercise: Exercise; picked: boolean; onToggle: (exercise: Exercise) => void }) {
  return (
    <button className={css.exercise} aria-pressed={picked} onClick={() => onToggle(exercise)}>
      <Picture id={exercise.id} />
      <b>{exercise.name}</b>
      <span>{picked ? 'Added' : `${exercise.muscle}, ${shortEquipment(exercise.equipment)}`}</span>
    </button>
  )
})
