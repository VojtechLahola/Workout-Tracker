import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { WEEKDAYS } from '../lib/dates'
import { plural } from '../lib/format'
import { MAX_ITEMS } from '../lib/logEdit'
import type { Exercise, Workout } from '../types'
import css from './Build.module.css'
import { ChosenExercise } from './build/ChosenExercise'
import { fillDraft, newDraft, parseWeight, readDraft, storeDraft, type Draft } from './build/draft'
import { keepItems } from '../lib/logEdit'
import { countSupersets, moveItem, toggleSuperset } from './build/order'
import { Picker } from './build/Picker'
import { readStart, TEMPLATES, type Template } from './workouts/templates'

/** Reps or seconds to begin with. */
const usualReps = (e: Exercise) => (e.unit === 'seconds' ? 30 : 8)
const addTo = (d: Draft, e: Exercise): Draft => (d.items.some((i) => i.exerciseId === e.id) ? d : { ...d, items: [...d.items, { exerciseId: e.id, sets: 3, reps: usualReps(e) }] })
const removeFrom = (d: Draft, id: string): Draft => ({ ...d, items: keepItems(d.items, (i) => i.exerciseId !== id) })

export default function Build() {
  const { workoutId } = useParams()
  return <Open key={workoutId ?? ''} id={workoutId} />
}

function Open({ id }: { id: string | undefined }) {
  const current = useApp().workout(id)
  // Stays the workout that was opened, also in the moment between deleting it and leaving the page.
  const [opened] = useState(current)
  const workout = opened ?? current
  if (!id || workout) return <Editor workout={workout} />
  return (
    <>
      <h1>Workout not found</h1>
      <section>
        <p className="muted">It may have been deleted.</p>
        <Link className="link" to="/workouts">Back to your workouts</Link>
      </section>
    </>
  )
}

function Editor({ workout }: { workout: Workout | undefined }) {
  const app = useApp()
  const { uid, backend, settings, catalog, plan } = app
  const navigate = useNavigate()
  const [id] = useState(() => workout?.id ?? crypto.randomUUID())
  const storageKey = `nextload-draft-${uid}-${workout?.id ?? 'new'}`
  const [stored] = useState(() => readDraft(storageKey))
  // A ready-made workout or a copy to begin with. Something unsaved is set aside for it, never thrown away.
  const { state, key: visit } = useLocation()
  const [start] = useState(() => (workout || stored?.visit === visit ? null : readStart(state)))
  const [setAside] = useState(() => (start && stored && (stored.name.trim() || stored.items.length) ? stored : null))
  const [initial] = useState(() => (start ? fillDraft(newDraft(undefined, settings.week), start, visit) : stored ?? newDraft(workout, settings.week)))
  const [draft, setDraft] = useState(initial)
  /** What the draft was filled in from, and the draft to go back to. */
  const [filled, setFilled] = useState(() => (start ? { from: start.from, before: setAside } : null))
  const [confirming, setConfirming] = useState(false)
  const save = useAction()
  const { setError } = save
  const panel = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLDivElement>(null)

  useEffect(() => { if (draft !== initial) storeDraft(storageKey, draft) }, [draft, initial, storageKey])

  const change = useCallback((fn: (draft: Draft) => Draft) => { setDraft(fn); setError(null) }, [setError])
  const toggle = useCallback((e: Exercise) => change((d) => (d.items.some((i) => i.exerciseId === e.id) ? removeFrom(d, e.id) : addTo(d, e))), [change])
  const add = useCallback((e: Exercise) => change((d) => addTo(d, e)), [change])
  const resetReps = useCallback((e: Exercise) => change((d) => ({ ...d, items: d.items.map((i) => (i.exerciseId === e.id ? { ...i, reps: usualReps(e) } : i)) })), [change])

  // On a computer the panel scrolls by itself. Show the exercise that was just added at its end.
  const count = draft.items.length
  const lastCount = useRef(count)
  useEffect(() => {
    if (count === lastCount.current + 1) scroller.current?.scrollTo(0, scroller.current.scrollHeight)
    lastCount.current = count
  }, [count])

  const lastWeight = (exerciseId: string) => plan.history(exerciseId).at(-1)?.weight
  const startWeight = (exerciseId: string) => draft.weights[exerciseId] ?? String(settings.startWeights[exerciseId] ?? '')
  const asksWeight = (exerciseId: string) => !!catalog.get(exerciseId)?.weighted && lastWeight(exerciseId) === undefined

  const toggleDay = (day: number) => change((d) => ({ ...d, days: d.days.includes(day) ? d.days.filter((x) => x !== day) : [...d.days, day].sort() }))
  const move = (index: number, by: -1 | 1) => change((d) => ({ ...d, items: moveItem(d.items, index, by) }))

  const fill = (template: Template) => {
    setFilled({ from: template.name, before: draft })
    change((d) => fillDraft(d, template))
    window.scrollTo(0, 0)
  }
  const goBack = () => {
    const before = filled?.before
    if (before) change(() => ({ ...before, visit }))
    setFilled(null)
  }

  const leave = () => {
    storeDraft(storageKey, filled && filled.before === setAside ? setAside : null)
    void navigate('/workouts')
  }

  async function saveWorkout() {
    const name = draft.name.trim()
    if (!name) return setError('Give the workout a name.')
    if (!count) return setError('Add at least one exercise.')
    if (count > MAX_ITEMS) return setError(`A workout can have at most ${MAX_ITEMS} exercises.`)
    const startWeights = { ...settings.startWeights }
    for (const { exerciseId } of draft.items.filter((i) => asksWeight(i.exerciseId))) {
      const weight = parseWeight(startWeight(exerciseId))
      if (weight === null) return setError(`Check the start weight of ${catalog.get(exerciseId)?.name}. Use a number in kg, for example 42.5.`)
      if (weight === undefined) delete startWeights[exerciseId]
      else startWeights[exerciseId] = weight
    }
    const week = settings.week.map((other, i) => (draft.days.includes(i) ? id : other === id ? null : other))
    const saved: Workout = { id, name, items: draft.items, createdAt: workout?.createdAt ?? Date.now() }
    if (await save.run(() => backend.saveWorkout(uid, saved, { week, startWeights }))) leave()
  }
  async function deleteWorkout() {
    const week = settings.week.map((other) => (other === id ? null : other))
    if (await save.run(() => backend.deleteWorkout(uid, id, week))) leave()
  }

  // On a phone the workout comes before the pictures when there is one to look at. On a computer they are side by side.
  const panelFirst = initial.items.length > 0 || !!filled
  const pictures = (
    <div key="picker" className={css.picker} ref={picker}>
      <Picker exercises={app.exercises} items={draft.items} onToggle={toggle} onAdd={add} onUnitChange={resetReps} />
      {count > 0 && (
        <div className={css.bar}>
          <b className="grow">{plural(count, 'exercise')}</b>
          <button className="primary" onClick={() => { panel.current?.scrollIntoView(); panel.current?.focus({ preventScroll: true }) }}>Review and save</button>
        </div>
      )}
    </div>
  )
  const chosen = (
    <div key="panel" className={`card ${css.panel}`} ref={panel} tabIndex={-1} role="group" aria-label="Your workout">
      <div className={`stack ${css.scroller}`} ref={scroller}>
        <label className="field">
          Workout name
          <input maxLength={30} autoComplete="off" placeholder="Push day" value={draft.name} onChange={(e) => { const name = e.target.value; change((d) => ({ ...d, name })) }} />
        </label>
        <div role="group" aria-labelledby="days">
          <p id="days" className={css.label}>Days of the week</p>
          <div className={css.days}>
            {WEEKDAYS.map((day, i) => <button key={day} aria-label={day} aria-pressed={draft.days.includes(i)} onClick={() => toggleDay(i)}>{day.slice(0, 3)}</button>)}
          </div>
          {draft.days.map((i) => {
            const other = app.workout(settings.week[i] ?? undefined)
            return other && other.id !== id && <p key={i} className={`muted small ${css.replaces}`}>This replaces {other.name} on {WEEKDAYS[i]}.</p>
          })}
        </div>
        {count ? (
          <div>
            {draft.items.some((i) => asksWeight(i.exerciseId)) && <p className={`muted small ${css.hint}`}>Start weight is what you lift the first time. You can leave it empty.</p>}
            {countSupersets(draft.items) > 0 && <p className={`muted small ${css.hint}`}>In a superset you take turns: one set of each, and rest after that.</p>}
            <ul className={css.list}>
              {draft.items.map((item, index) => (
                <ChosenExercise
                  key={item.exerciseId} item={item} exercise={catalog.get(item.exerciseId)}
                  next={index < count - 1 ? catalog.get(draft.items[index + 1]!.exerciseId)?.name ?? 'Unknown exercise' : undefined} joined={!!draft.items[index - 1]?.withNext}
                  isFirst={index === 0} isLast={index === count - 1}
                  lastWeight={lastWeight(item.exerciseId)} startWeight={startWeight(item.exerciseId)}
                  onChange={(next) => change((d) => ({ ...d, items: d.items.map((x) => (x.exerciseId === next.exerciseId ? next : x)) }))}
                  onStartWeight={(text) => change((d) => ({ ...d, weights: { ...d.weights, [item.exerciseId]: text } }))}
                  onMove={(by) => move(index, by)}
                  onRemove={() => change((d) => removeFrom(d, item.exerciseId))}
                  onSuperset={() => change((d) => ({ ...d, items: toggleSuperset(d.items, index) }))}
                />
              ))}
            </ul>
            {panelFirst && <button className={`secondary ${css.more}`} onClick={() => picker.current?.scrollIntoView()}>Add more exercises</button>}
          </div>
        ) : <p className="muted">Choose exercises by their pictures to add them here.</p>}
      </div>

      <div className={css.actions}>
        {save.error && <p className="error" role="alert">{save.error}</p>}
        {confirming ? (
          <>
            <p><b>Delete {workout?.name}?</b> It is also taken out of your week. The weights you already lifted stay in your progress.</p>
            <button className={`secondary ${css.delete}`} disabled={save.busy} onClick={() => void deleteWorkout()}>Yes, delete it</button>
            <button className="secondary" autoFocus onClick={() => setConfirming(false)}>Keep it</button>
          </>
        ) : (
          <>
            <div className="row">
              <button className="primary grow" disabled={save.busy} onClick={() => void saveWorkout()}>Save workout</button>
              <button className="secondary" onClick={leave}>Cancel</button>
            </div>
            {workout && <button className="secondary" onClick={() => { setError(null); setConfirming(true) }}>Delete workout</button>}
          </>
        )}
      </div>
    </div>
  )

  return (
    <>
      <div className={css.top}>
        <h1>{workout ? 'Edit workout' : 'Build a workout'}</h1>
        {stored && !start && !filled && <p className="muted">Your unsaved changes are still here.</p>}
        {filled && <p className="muted" role="status">Started from {filled.from}. Change what you like and choose your days. Nothing is saved yet.</p>}
        {filled?.before && <button className="link" onClick={goBack}>{filled.before === setAside ? `Go back to your unsaved ${setAside.name.trim() || 'workout'}` : 'Undo'}</button>}
      </div>
      {!workout && !panelFirst && (
        <div>
          <p id="ready" className={css.label}>Start from a ready-made workout, or choose exercises below</p>
          <div className={`${css.chips} ${css.ready}`} role="group" aria-labelledby="ready">
            {TEMPLATES.map((t) => <button key={t.name} onClick={() => fill(t)}>{t.name}</button>)}
          </div>
        </div>
      )}
      <section className={`two ${css.columns}`}>{panelFirst ? [chosen, pictures] : [pictures, chosen]}</section>
    </>
  )
}
