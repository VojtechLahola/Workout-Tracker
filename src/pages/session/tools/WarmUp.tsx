import { kg } from '../../../lib/format'
import type { Exercise } from '../../../types'
import { More } from '../../schedule/More'
import css from './Tools.module.css'
import { warmUpSets } from './warmUpSets'

/** Lighter sets to do first. Folded away, and nothing at all when they make no sense. */
export function WarmUp({ exercise, weight }: { exercise: Exercise | undefined; weight: number }) {
  const sets = exercise ? warmUpSets(exercise, weight) : []
  if (!sets.length) return null
  return (
    <More title="Warm-up sets">
      <ol className={css.warmUp}>
        {sets.map((s) => (
          <li key={s.weight}>
            <b className="num">{kg(s.weight)} kg</b>
            <span className="num">{s.reps} reps</span>
            {s.bar && <span className="muted small">Empty bar</span>}
          </li>
        ))}
      </ol>
      <p className="muted small">Lighter sets to get ready for {kg(weight)} kg. You do not tick these off.</p>
    </More>
  )
}
