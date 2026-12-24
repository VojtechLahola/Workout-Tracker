import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { useAction } from '../../../components/useAction'
import { useApp } from '../../../data/app'
import { relativeDate } from '../../../lib/dates'
import { kg, plural } from '../../../lib/format'
import { swapItem, removeItem } from '../../../lib/logEdit'
import { WINS_TO_INCREASE, type PlannedDay } from '../../../lib/progression'
import type { Exercise, Settings, WorkoutLog } from '../../../types'
import { searchExercises } from '../../build/search'
import { recall } from '../../lift/remember'
import { Nothing, SearchField } from './AddExercise'
import { movedItems, replacement, setsDone } from './change'
import { restChoices, restLabel, stepChoices, withChoice } from './choices'
import { Dialog } from './Dialog'
import { ExerciseList } from './ExerciseList'
import { NoteEditor } from './Note'
import { similarExercises } from './similar'
import css from './Tools.module.css'

interface Props {
  day: PlannedDay
  exerciseId: string
  log: WorkoutLog | undefined
  update: (change: (log: WorkoutLog) => WorkoutLog) => void
}

/** The button with three dots next to an exercise, and everything behind it. */
export function ExerciseMenu(props: Props) {
  const [open, setOpen] = useState(false)
  const name = useApp().catalog.get(props.exerciseId)?.name ?? 'Unknown exercise'
  return (
    <>
      <button className="square" aria-label={`Options for ${name}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </button>
      {open && <Menu {...props} name={name} onClose={() => setOpen(false)} />}
    </>
  )
}

/** What the window shows. In `lose` it asks before finished sets are thrown away, for a swap or (without `to`) for removing. */
type View = { is: 'menu' } | { is: 'swap' } | { is: 'note' } | { is: 'lose'; to?: Exercise }

function Menu({ day, exerciseId: id, log, update, name, onClose }: Props & { name: string; onClose: () => void }) {
  const { catalog, settings, today } = useApp()
  const [view, setView] = useState<View>({ is: 'menu' })
  const menu = () => setView({ is: 'menu' })

  const exercise = catalog.get(id)
  const items = log?.items ?? day.exercises
  const item = items.find((i) => i.exerciseId === id)
  const ticked = setsDone(log, id)
  const possible = day.date <= today
  const weight = log?.entries[id]?.weight ?? day.exercises.find((e) => e.exerciseId === id)?.weight ?? 0
  const when = relativeDate(day.date, today)

  const leave = (change: (log: WorkoutLog) => WorkoutLog) => {
    onClose()
    update(change)
  }
  const swap = (to: Exercise) => leave((l) => {
    const old = l.items.find((i) => i.exerciseId === id)
    return old ? swapItem(l, id, replacement(old, exercise?.unit ?? 'reps', to)) : l
  })
  const remove = () => leave((l) => removeItem(l, id))
  const move = (by: -1 | 1) => update((l) => ({ ...l, items: movedItems(l.items, id, by) ?? l.items }))

  if (view.is === 'swap') {
    return (
      <Dialog title={`Swap ${name}`} onClose={onClose} onBack={menu} tall>
        <Swap when={when} exercise={exercise} taken={new Set(items.map((i) => i.exerciseId))} onPick={(to) => (ticked ? setView({ is: 'lose', to }) : swap(to))} />
      </Dialog>
    )
  }
  if (view.is === 'note') return <Dialog title={`Note for ${name}`} onClose={onClose} onBack={menu}><NoteEditor exerciseId={id} onDone={menu} /></Dialog>
  if (view.is === 'lose') {
    const { to } = view
    const back = () => setView({ is: to ? 'swap' : 'menu' })
    const lost = plural(ticked, 'finished set')
    return (
      <Dialog title={to ? `Swap for ${to.name}?` : `Remove ${name}?`} onClose={onClose} onBack={back}>
        <p>You already did {plural(ticked, 'set')} of {name} {when === 'today' ? 'today' : 'on this day'}. {ticked === 1 ? 'It is' : 'They are'} lost if you {to ? 'swap it' : 'remove it'}.</p>
        <div className={css.buttons}>
          <button className="secondary" onClick={() => (to ? swap(to) : remove())}>{to ? 'Swap' : 'Remove'} and lose {lost}</button>
          <button className="secondary" onClick={back}>Keep {name}</button>
        </div>
      </Dialog>
    )
  }

  const up = movedItems(items, id, -1)
  const down = movedItems(items, id, 1)
  const place = items.findIndex((i) => i.exerciseId === id) + 1
  return (
    <Dialog title={name} onClose={onClose}>
      <section className={css.part}>
        <h3>Only {when}</h3>
        {possible && item ? (
          <>
            <p className="muted small">Your saved workout stays the same.</p>
            <button className={css.item} onClick={() => setView({ is: 'swap' })}><span>Swap for another exercise</span><Icon name="right" /></button>
            {(up || down) && (
              <div className={css.move}>
                <span role="status">Exercise {place} of {items.length}</span>
                <button className="square" aria-label="Move up" disabled={!up} onClick={() => move(-1)}><Icon name="up" /></button>
                <button className="square" aria-label="Move down" disabled={!down} onClick={() => move(1)}><Icon name="down" /></button>
              </div>
            )}
            {items.length > 1 && <button className={css.item} onClick={() => (ticked ? setView({ is: 'lose' }) : remove())}><span className={css.bad}>Remove from this day</span></button>}
          </>
        ) : <p className="muted small">You can swap, move or remove exercises when the day is here.</p>}
      </section>
      <section className={css.part}>
        <h3>Every time</h3>
        <Choices id={id} exercise={exercise} weight={weight} />
        <button className={css.item} onClick={() => setView({ is: 'note' })}>
          <span>{settings.notes[id] ? 'Change your note' : 'Add a note'}{settings.notes[id] && <small className="muted">{settings.notes[id]}</small>}</span><Icon name="right" />
        </button>
        {/* An own exercise has no instructions, so there is nothing to see. */}
        {exercise && !exercise.own && <Link className={css.item} to={`/lift/${day.date}/${id}`}><span>See how to do it</span><Icon name="right" /></Link>}
      </section>
    </Dialog>
  )
}

/** Similar exercises first. Searching looks through all of them. */
function Swap({ when, exercise, taken, onPick }: { when: string; exercise: Exercise | undefined; taken: ReadonlySet<string>; onPick: (to: Exercise) => void }) {
  const { exercises } = useApp()
  const [query, setQuery] = useState('')
  const search = useDeferredValue(query).trim()
  const found = search || !exercise ? searchExercises(exercises, search) : similarExercises(exercise, exercises, taken)
  return (
    <>
      <p className="muted">Only {when}. Your saved workout stays the same.</p>
      <SearchField label="Find another exercise" value={query} onChange={setQuery} />
      {!search && exercise && found.length > 0 && <h3>Similar exercises</h3>}
      {found.length > 0 ? <ExerciseList key={search} exercises={found} action="Swap" taken={taken} onPick={onPick} />
        : search ? <Nothing query={search} />
        : <p>There is nothing similar. Search for another exercise.</p>}
    </>
  )
}

/** The rest and the step of one exercise. An empty choice means the usual one. */
function Choices({ id, exercise, weight }: { id: string; exercise: Exercise | undefined; weight: number }) {
  const { uid, backend, settings } = useApp()
  const save = useAction()
  const usualRest = recall('rest-length', 120, (v) => typeof v === 'number')
  const rest = settings.rests[id]
  const step = settings.steps[id]
  const choose = (key: 'rests' | 'steps', value: string) =>
    void save.run(() => backend.updateSettings(uid, { [key]: withChoice(settings[key], id, value === '' ? undefined : Number(value)) } satisfies Partial<Settings>))
  // Body weight stays body weight until some weight is added.
  const goesUp = !!exercise && (exercise.weighted || weight > 0)
  return (
    <>
      <label className={css.choice}>
        <span>Rest after a set</span>
        <select value={rest ?? ''} onChange={(e) => choose('rests', e.target.value)}>
          <option value="">Usual ({restLabel(usualRest)})</option>
          {restChoices(rest).map((s) => <option key={s} value={s}>{s ? restLabel(s) : 'No rest'}</option>)}
        </select>
      </label>
      {goesUp && (
        <label className={css.choice}>
          <span>Weight goes up by<small className="muted">Each time you finish every {exercise.unit === 'seconds' ? 'set' : 'rep'} {WINS_TO_INCREASE} times in a row.</small></span>
          <select value={step ?? ''} onChange={(e) => choose('steps', e.target.value)}>
            <option value="">Usual{step === undefined && ` (${kg(exercise.step)} kg)`}</option>
            {stepChoices(step).map((s) => <option key={s} value={s}>{kg(s)} kg</option>)}
          </select>
        </label>
      )}
      {save.error && <p className="error" role="alert">{save.error}</p>}
    </>
  )
}
