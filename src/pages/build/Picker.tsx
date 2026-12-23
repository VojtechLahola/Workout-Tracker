import { memo, useDeferredValue, useMemo, useState } from 'react'
import { Picture } from '../../components/Picture'
import type { Exercise, Muscle, WorkoutItem } from '../../types'
import css from '../Build.module.css'
import { searchExercises } from './search'

const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body']
const PAGE = 24

/** Search, muscle filter and the grid of pictures. Memoized: typing a name in the panel does not touch it. */
export const Picker = memo(function Picker({ exercises, items, onToggle }: { exercises: Exercise[]; items: WorkoutItem[]; onToggle: (exercise: Exercise) => void }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [limit, setLimit] = useState(PAGE)
  // The field updates first and the grid follows, so typing stays quick.
  const search = useDeferredValue(query)
  const found = useMemo(() => searchExercises(muscle ? exercises.filter((e) => e.muscle === muscle) : exercises, search), [exercises, muscle, search])
  const picked = new Set(items.map((i) => i.exerciseId))
  const filter = (m: Muscle | null) => { setMuscle(m); setLimit(PAGE) }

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
      <div className={css.muscles} role="group" aria-label="Muscle">
        <button aria-pressed={!muscle} onClick={() => filter(null)}>All</button>
        {MUSCLES.map((m) => <button key={m} aria-pressed={m === muscle} onClick={() => filter(m)}>{m}</button>)}
      </div>
      {found.length ? (
        <div className={css.pictures}>
          {found.slice(0, limit).map((e) => <Card key={e.id} exercise={e} picked={picked.has(e.id)} onToggle={onToggle} />)}
        </div>
      ) : (
        <div role="status">
          <p>No exercises found.</p>
          <button className="link" onClick={() => { setQuery(''); filter(null) }}>Show all exercises</button>
        </div>
      )}
      {found.length > limit && <button className="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </>
  )
})

const Card = memo(function Card({ exercise, picked, onToggle }: { exercise: Exercise; picked: boolean; onToggle: (exercise: Exercise) => void }) {
  return (
    <button className={css.exercise} aria-pressed={picked} onClick={() => onToggle(exercise)}>
      <Picture id={exercise.id} />
      <b>{exercise.name}</b>
      <span>{picked ? 'Added' : exercise.muscle}</span>
    </button>
  )
})
