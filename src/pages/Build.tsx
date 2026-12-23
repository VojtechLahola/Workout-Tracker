import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { WEEKDAYS } from '../lib/dates'
import { plural } from '../lib/format'
import type { Exercise, Workout } from '../types'
import css from './Build.module.css'
import { ChosenExercise } from './build/ChosenExercise'
import { newDraft, parseWeight, readDraft, storeDraft, type Draft } from './build/draft'
import { Picker } from './build/Picker'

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
  const [initial] = useState(() => stored ?? newDraft(workout, settings.week))
  const [draft, setDraft] = useState(initial)
  const [confirming, setConfirming] = useState(false)
  const save = useAction()
  const { setError } = save
  const panel = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => { if (draft !== initial) storeDraft(storageKey, draft) }, [draft, initial, storageKey])

  const change = useCallback((fn: (draft: Draft) => Draft) => { setDraft(fn); setError(null) }, [setError])
  const toggle = useCallback((e: Exercise) => change((d) => ({
    ...d,
    items: d.items.some((i) => i.exerciseId === e.id)
      ? d.items.filter((i) => i.exerciseId !== e.id)
      : [...d.items, { exerciseId: e.id, sets: 3, reps: e.unit === 'seconds' ? 30 : 8 }],
  })), [change])

  // On a computer the panel scrolls by itself. Show the exercise that was just added at its end.
  const count = draft.items.length
  const lastCount = useRef(count)
  useEffect(() => {
    if (count > lastCount.current) scroller.current?.scrollTo(0, scroller.current.scrollHeight)
    lastCount.current = count
  }, [count])

  const lastWeight = (exerciseId: string) => plan.history(exerciseId).at(-1)?.weight
  const startWeight = (exerciseId: string) => draft.weights[exerciseId] ?? String(settings.startWeights[exerciseId] ?? '')
  const asksWeight = (exerciseId: string) => !!catalog.get(exerciseId)?.weighted && lastWeight(exerciseId) === undefined

  const toggleDay = (day: number) => change((d) => ({ ...d, days: d.days.includes(day) ? d.days.filter((x) => x !== day) : [...d.days, day].sort() }))
  const move = (index: number, by: -1 | 1) => change((d) => {
    const items = [...d.items]
    items.splice(index + by, 0, ...items.splice(index, 1))
    return { ...d, items }
  })

  const leave = () => { storeDraft(storageKey, null); void navigate('/workouts') }

  async function saveWorkout() {
    const name = draft.name.trim()
    if (!name) return setError('Give the workout a name.')
    if (!count) return setError('Add at least one exercise.')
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

  return (
    <>
      <div>
        <h1>{workout ? 'Edit workout' : 'Build a workout'}</h1>
        {stored && <p className="muted">Your unsaved changes are still here.</p>}
      </div>
      <section className="two">
        <div className={css.picker}>
          <Picker exercises={app.exercises} items={draft.items} onToggle={toggle} />
          {count > 0 && (
            <div className={css.bar}>
              <b className="grow">{plural(count, 'exercise')}</b>
              <button className="primary" onClick={() => { panel.current?.scrollIntoView(); panel.current?.focus({ preventScroll: true }) }}>Continue</button>
            </div>
          )}
        </div>

        <div className={`card ${css.panel}`} ref={panel} tabIndex={-1} role="group" aria-label="Your workout">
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
                <ul className={css.list}>
                  {draft.items.map((item, index) => (
                    <ChosenExercise
                      key={item.exerciseId} item={item} exercise={catalog.get(item.exerciseId)} isFirst={index === 0} isLast={index === count - 1}
                      lastWeight={lastWeight(item.exerciseId)} startWeight={startWeight(item.exerciseId)}
                      onChange={(next) => change((d) => ({ ...d, items: d.items.map((x) => (x.exerciseId === next.exerciseId ? next : x)) }))}
                      onStartWeight={(text) => change((d) => ({ ...d, weights: { ...d.weights, [item.exerciseId]: text } }))}
                      onMove={(by) => move(index, by)}
                      onRemove={() => change((d) => ({ ...d, items: d.items.filter((x) => x.exerciseId !== item.exerciseId) }))}
                    />
                  ))}
                </ul>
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
      </section>
    </>
  )
}
