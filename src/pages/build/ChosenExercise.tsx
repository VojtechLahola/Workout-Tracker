import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { weightLabel } from '../../lib/format'
import type { Exercise, WorkoutItem } from '../../types'
import css from '../Build.module.css'

/** One exercise in the panel: sets, reps, the weight to begin with and its place in the order. */
export function ChosenExercise({ item, exercise, next, joined, isFirst, isLast, lastWeight, startWeight, onChange, onStartWeight, onMove, onRemove, onSuperset }: {
  item: WorkoutItem
  /** Undefined when the catalog no longer has it. */
  exercise: Exercise | undefined
  /** Name of the exercise that follows. Undefined for the last one. */
  next: string | undefined
  /** In a superset with the exercise before it. */
  joined: boolean
  isFirst: boolean
  isLast: boolean
  /** Weight of the last finished lift. The plan goes on from there, so no start weight is asked. */
  lastWeight: number | undefined
  startWeight: string
  onChange: (item: WorkoutItem) => void
  onStartWeight: (text: string) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
  /** Turns the superset with the next exercise on or off. */
  onSuperset: () => void
}) {
  const name = exercise?.name ?? 'Unknown exercise'
  const hold = exercise?.unit === 'seconds'
  return (
    <li className={`${css.chosen} ${joined || item.withNext ? css.joined : ''} ${joined ? css.follows : ''}`}>
      <div className={css.chosenHead}>
        {exercise ? <Picture id={exercise.id} /> : <span className="picture" />}
        <b className="grow">{name}</b>
        <button className={css.quiet} aria-label={`Remove ${name}`} onClick={onRemove}><Icon name="close" /></button>
      </div>
      <div className={css.steppers}>
        <Stepper label="sets" of={name} value={item.sets} min={1} max={10} onChange={(sets) => onChange({ ...item, sets })} />
        {hold
          ? <Stepper label="seconds" of={name} value={item.reps} min={5} max={300} step={5} onChange={(reps) => onChange({ ...item, reps })} />
          : <Stepper label="reps" of={name} value={item.reps} min={1} max={30} onChange={(reps) => onChange({ ...item, reps })} />}
      </div>
      <div className={css.weight}>
        {!exercise?.weighted ? <span className="grow muted">{exercise && 'Body weight'}</span>
          : lastWeight !== undefined ? <span className="grow muted">Last lifted: {weightLabel(lastWeight)}</span> : (
            <label className="grow">
              Start weight
              <input inputMode="decimal" autoComplete="off" maxLength={7} aria-label={`Start weight for ${name} in kg`} value={startWeight} onChange={(e) => onStartWeight(e.target.value)} />
              kg
            </label>
          )}
        <button className={css.quiet} aria-label={`Move ${name} up`} disabled={isFirst} onClick={() => onMove(-1)}><Icon name="up" /></button>
        <button className={css.quiet} aria-label={`Move ${name} down`} disabled={isLast} onClick={() => onMove(1)}><Icon name="down" /></button>
      </div>
      {next && (
        <button className={css.superset} aria-pressed={!!item.withNext} aria-label={`Do as superset with the next: ${name} and ${next}`} onClick={onSuperset}>
          <Icon name={item.withNext ? 'check' : 'plus'} />Do as superset with the next
        </button>
      )}
    </li>
  )
}

function Stepper({ label, of, value, min, max, step = 1, onChange }: { label: 'sets' | 'reps' | 'seconds'; of: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  const move = (by: number) => onChange(Math.max(min, Math.min(max, Math.round((value + by) / step) * step)))
  const short = label === 'seconds' ? 'sec' : value === 1 ? label.slice(0, -1) : label
  return (
    <div role="group" aria-label={`${label} of ${of}`}>
      <button aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => move(-step)}><Icon name="minus" /></button>
      <span aria-live="polite"><b className="num">{value}</b> {short}</span>
      <button aria-label={`More ${label}`} disabled={value >= max} onClick={() => move(step)}><Icon name="plus" /></button>
    </div>
  )
}
