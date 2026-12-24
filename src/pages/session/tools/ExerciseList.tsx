import { useState } from 'react'
import { Picture } from '../../../components/Picture'
import type { Exercise } from '../../../types'
import css from './Tools.module.css'

const PAGE = 20

/** Rows with a picture. Give it a key that changes with the search, so it starts at the top again. */
export function ExerciseList({ exercises, action, taken, onPick }: {
  exercises: readonly Exercise[]
  /** What choosing a row does: "Add" or "Swap". */
  action: string
  /** Exercises that are in this workout already, so they cannot be chosen. */
  taken: ReadonlySet<string>
  onPick: (exercise: Exercise) => void
}) {
  const [limit, setLimit] = useState(PAGE)
  return (
    <>
      <ul className={css.list}>
        {exercises.slice(0, limit).map((e) => (
          <li key={e.id}>
            <button disabled={taken.has(e.id)} onClick={() => onPick(e)}>
              <Picture id={e.id} />
              <span>
                <b>{e.name}</b>
                <span className="muted small">{taken.has(e.id) ? 'Already in this workout' : `${e.muscle}, ${e.equipment === 'bodyweight' ? 'body weight' : e.equipment}`}</span>
              </span>
              {!taken.has(e.id) && <span className="accent">{action}</span>}
            </button>
          </li>
        ))}
      </ul>
      {exercises.length > limit && <button className="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </>
  )
}
