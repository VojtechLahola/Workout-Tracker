import { Icon } from '../../components/Icon'
import { weightLabel } from '../../lib/format'
import type { Exercise, WorkoutItem } from '../../types'
import css from '../Build.module.css'

/** One exercise in the panel: order, sets, reps and the weight to begin with. */
export function ChosenExercise({ item, exercise, isFirst, isLast, lastWeight, startWeight, onChange, onStartWeight, onMove, onRemove }: {
  item: WorkoutItem
  /** Undefined when the catalog no longer has it. */
  exercise: Exercise | undefined
  isFirst: boolean
  isLast: boolean
  /** Weight of the last finished lift. The plan goes on from there, so no start weight is asked. */
  lastWeight: number | undefined
  startWeight: string
  onChange: (item: WorkoutItem) => void
  onStartWeight: (text: string) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}) {
  const name = exercise?.name ?? 'Unknown exercise'
  const hold = exercise?.unit === 'seconds'
  return (
    <li className={css.chosen}>
      <div className={css.chosenHead}>
        <b className="grow">{name}</b>
        <button className={`square ${css.up}`} aria-label={`Move ${name} up`} disabled={isFirst} onClick={() => onMove(-1)}><Icon name="left" /></button>
        <button className={`square ${css.down}`} aria-label={`Move ${name} down`} disabled={isLast} onClick={() => onMove(1)}><Icon name="left" /></button>
        <button className="square" aria-label={`Remove ${name}`} onClick={onRemove}>×</button>
      </div>
      <div className={css.steppers}>
        <Stepper label="sets" of={name} value={item.sets} min={1} max={10} onChange={(sets) => onChange({ ...item, sets })} />
        {hold
          ? <Stepper label="seconds" of={name} value={item.reps} min={5} max={300} step={5} onChange={(reps) => onChange({ ...item, reps })} />
          : <Stepper label="reps" of={name} value={item.reps} min={1} max={30} onChange={(reps) => onChange({ ...item, reps })} />}
      </div>
      {exercise?.weighted && (lastWeight === undefined ? (
        <label className={css.weight}>
          Start weight
          <input inputMode="decimal" autoComplete="off" maxLength={7} aria-label={`Start weight for ${name} in kg`} value={startWeight} onChange={(e) => onStartWeight(e.target.value)} />
          kg
        </label>
      ) : <p className="muted small">Last lifted: {weightLabel(lastWeight)}</p>)}
    </li>
  )
}

function Stepper({ label, of, value, min, max, step = 1, onChange }: { label: string; of: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  const move = (by: number) => onChange(Math.max(min, Math.min(max, Math.round((value + by) / step) * step)))
  return (
    <div role="group" aria-label={`${label} of ${of}`}>
      <button className="square" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => move(-step)}>−</button>
      <b aria-live="polite">{value}</b>
      <button className="square" aria-label={`More ${label}`} disabled={value >= max} onClick={() => move(step)}>+</button>
      {label}
    </div>
  )
}
