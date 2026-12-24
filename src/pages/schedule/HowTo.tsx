import { useState } from 'react'
import { Picture } from '../../components/Picture'
import { loadDetails } from '../../lib/catalog'
import type { Exercise, ExerciseDetails } from '../../types'
import css from '../Lift.module.css'
import { More } from './More'

/** Pictures, instructions and tips. The texts are loaded when the section is opened. */
export function HowTo({ exercise }: { exercise: Exercise }) {
  const [details, setDetails] = useState<ExerciseDetails | null>()
  const [failed, setFailed] = useState(false)
  const load = () => {
    if (details !== undefined) return
    setFailed(false)
    loadDetails(exercise.id).then((d) => setDetails(d ?? null), () => setFailed(true))
  }
  if (exercise.own) {
    return (
      <More title="How to do it">
        <p className="muted">You made this exercise yourself, so there are no pictures or instructions. Write down what you want to remember in its note.</p>
      </More>
    )
  }
  return (
    <More title="How to do it" onOpen={load}>
      <div className={css.poses}>
        {exercise.poses === 2 && <figure><Picture id={exercise.id} pose="start" /><figcaption className="muted">Start</figcaption></figure>}
        <figure><Picture id={exercise.id} />{exercise.poses === 2 && <figcaption className="muted">End</figcaption>}</figure>
      </div>
      {failed ? <p className="error" role="alert">The instructions could not be loaded. <button className="link" onClick={load}>Try again</button></p>
        : details === undefined ? <p className="muted" role="status">Loading...</p>
        : !details ? <p className="muted">There are no instructions for this exercise.</p>
        : (
          <div className={css.text}>
            <ol>{details.instructions.map((t) => <li key={t}>{t}</li>)}</ol>
            {details.tips.length > 0 && <><h3>Tips</h3><ul>{details.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
          </div>
        )}
    </More>
  )
}
