import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { kg, weightLabel } from '../../lib/format'
import { addSet, removeSet } from '../../lib/logEdit'
import { hitTarget, isDone, isLifted, type PlannedDay, type PlannedExercise } from '../../lib/progression'
import type { WorkoutLog } from '../../types'
import { lastTime } from '../lift/history'
import { NumberField, Stepper, stopTyping } from '../lift/NumberField'
import { setsText } from '../lift/sets'
import type { useLog } from '../lift/useLog'
import { useSets } from '../lift/useSets'
import css from './ExerciseBlock.module.css'
import { ExerciseMenu } from './tools/ExerciseMenu'
import { Note } from './tools/Note'
import { WarmUp } from './tools/WarmUp'

/** One exercise of the workout with all of its sets. A finished one is a single line until it is opened. */
export function ExerciseBlock({ day, planned, log, update, current, near, record, onTick }: {
  day: PlannedDay
  planned: PlannedExercise
  log: WorkoutLog | undefined
  update: ReturnType<typeof useLog>['update']
  /** The exercise to do now. */
  current: boolean
  /** It or another exercise of its superset is the current one. */
  near: boolean
  /** A set of today beat everything before it. */
  record: boolean
  /** A set was ticked on or off, with the log as it is after that. */
  onTick: (id: string, done: boolean, after: WorkoutLog) => void
}) {
  const { logs, today, settings } = useApp()
  const id = planned.exerciseId
  const { exercise, entry, sets, weight, unit, change, weightField, weightStepper, repsField, repsStepper, tick, error } = useSets(planned, day.date, log, update)
  const [opened, setOpened] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [askWeight, setAskWeight] = useState(false)
  const block = useRef<HTMLDivElement>(null)

  const name = exercise?.name ?? 'Unknown exercise'
  const done = isDone(log?.entries[id])
  const next = current ? sets.findIndex((s) => !s.done) : -1
  // Opening it is only for the finish it was opened for.
  useEffect(() => { if (!done) setOpened(false) }, [done])

  const newRecord = record && <span className={`accent small ${css.record}`}>New record</span>
  if (done && !opened) {
    return (
      <button className={css.folded} aria-expanded={false} onClick={() => setOpened(true)}>
        <Icon name="check" />
        <span className="grow"><b>{name}</b><span className="muted small num">{setsText(entry, unit, kg)}</span></span>
        {newRecord}
        <Icon name="down" />
      </button>
    )
  }

  const tickSet = (index: number) => {
    if (weight === null && !sets[index]!.done) {
      setAskWeight(true)
      block.current?.querySelector('input')?.focus()
      return
    }
    stopTyping()
    const after = tick(index)
    if (after) onTick(id, !sets[index]!.done, after)
  }
  const last = lastTime(logs, id, day.date)
  const weighted = exercise?.weighted ?? true
  const started = isLifted(log?.entries[id])
  const missed = done && !hitTarget(entry)
  return (
    <div ref={block} className={`${css.block} ${current ? css.current : ''}`} data-current={current || undefined}>
      <div className={css.top}>
        <Picture id={id} />
        <div>
          <h2><Link to={`/lift/${day.date}/${id}`}>{name}</Link></h2>
          <p className="muted small num">{last ? `${day.date < today ? 'The time before' : 'Last time'} ${setsText(last.entry, unit, kg)}` : 'First time'}</p>
          {!started && planned.increase > 0 && <p className="accent small num">Up {weightLabel(planned.increase)}</p>}
          {!started && planned.lowered && <p className="small num">{kg(planned.lowered.by)} kg less {planned.lowered.why === 'break' ? 'after a long break' : 'to get past missed reps'}</p>}
          {newRecord}
        </div>
        <ExerciseMenu day={day} exerciseId={id} log={log} update={update} />
      </div>
      {/* Exercises that wait only show a note that is there, so the whole workout stays short. */}
      {(near || settings.notes[id]) && (
        <div className={css.extras}>
          <Note exerciseId={id} />
          {near && !started && !!weight && <WarmUp exercise={exercise} weight={weight} />}
        </div>
      )}

      {weight === null && (
        askWeight ? <p className="error small" role="alert">Set your weight first, then tick off the set.</p>
          : <p className="small">Type the weight you want to start with. After that it is calculated for you.</p>
      )}
      <div className={css.heads} aria-hidden="true"><span>Set</span><span>{weighted ? 'kg' : 'Extra kg'}</span><span>{unit === 'reps' ? 'Reps' : 'Seconds'}</span><span>{removing ? '' : 'Done'}</span></div>
      <ul className={css.sets}>
        {sets.map((set, i) => {
          const n = i + 1
          return (
            <li key={i} className={set.done ? css.done : i === next ? css.next : ''}>
              <b className="num"><span className={css.spoken}>Set </span>{n}</b>
              <NumberField label={`Weight of set ${n} in kg`} zero={weighted ? undefined : '–'} {...weightField(i)} />
              <NumberField label={`${unit === 'reps' ? 'Reps' : 'Seconds'} in set ${n}`} {...repsField(i)} />
              {removing
                ? <button className={css.remove} aria-label={`Remove set ${n}`} onClick={() => { change((e) => removeSet(e, i)); setRemoving(false) }}><Icon name="close" /></button>
                : <button className={css.tick} aria-label={`Set ${n} done`} aria-pressed={set.done} onClick={() => tickSet(i)}><Icon name="check" /></button>}
              {i === next && !removing && (
                <>
                  <Stepper className={css.weightSteps} what="weight" {...weightStepper(i)} />
                  <Stepper className={css.repsSteps} what={unit} {...repsStepper(i)} />
                </>
              )}
            </li>
          )
        })}
      </ul>
      {missed && <p className="muted small">Some sets were below {entry.target} {unit}, so the weight does not go up yet.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className={css.actions}>
        <button className="link" disabled={sets.length >= 20} onClick={() => change(addSet)}>Add a set</button>
        {sets.length > 1 && <button className="link" onClick={() => setRemoving(!removing)}>{removing ? 'Keep all sets' : 'Remove a set'}</button>}
        {done && <button className={`link ${css.fold}`} onClick={() => setOpened(false)}>Show less</button>}
      </div>
    </div>
  )
}
