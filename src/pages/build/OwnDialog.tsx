import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { kg } from '../../lib/format'
import type { Exercise, OwnExercise } from '../../types'
import dialogCss from '../workouts/ShareDialog.module.css'
import { EQUIPMENT } from './equipment'
import css from './OwnDialog.module.css'
import { formOf, MAX_NAME, MUSCLES, newForm, readForm, sameName, usualStep, type Form } from './ownExercise'

const asExercise = ({ createdAt: _, hidden: __, ...e }: OwnExercise): Exercise => ({ ...e, poses: 1, own: true })

/** Makes an exercise of your own, or changes one. */
export function OwnDialog({ exercise, name = '', onAdd, onUnitChange, onClose }: {
  /** The one to change. Left out for a new one. */
  exercise?: Exercise
  /** What was typed in the search, to begin with. */
  name?: string
  onAdd: (exercise: Exercise) => void
  /** Now counted in reps instead of seconds, or the other way around. */
  onUnitChange: (exercise: Exercise) => void
  onClose: () => void
}) {
  const { uid, backend, settings, exercises, ownExercises } = useApp()
  const [form, setForm] = useState<Form>(() => (exercise ? formOf(exercise) : newForm(name)))
  const [base] = useState(() => ownExercises.find((e) => e.id === exercise?.id) ?? { id: `own-${crypto.randomUUID()}`, createdAt: Date.now() })
  /** Another exercise that has this name already. */
  const [taken, setTaken] = useState<Exercise | OwnExercise>()
  const [removing, setRemoving] = useState(false)
  const { run, busy, error, setError } = useAction()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const id = useId()

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  const close = () => dialog.current?.close()
  const change = (patch: Partial<Form>) => { setForm({ ...form, ...patch }); setTaken(undefined); setError(null) }

  async function save() {
    setTaken(undefined)
    const saved = readForm(form, base)
    if (typeof saved === 'string') return setError(saved)
    const other = sameName(saved.name, exercises, saved.id) ?? sameName(saved.name, ownExercises, saved.id)
    if (other) { setError(null); return setTaken(other) }
    const done = await run(async () => {
      // The step in the dialog is the one that counts, so an earlier choice for this exercise goes away.
      const { [saved.id]: step, ...steps } = settings.steps
      if (step !== undefined) await backend.updateSettings(uid, { steps })
      await backend.saveOwnExercise(uid, saved)
    })
    if (!done) return
    if (!exercise) onAdd(asExercise(saved))
    else if (exercise.unit !== saved.unit) onUnitChange(asExercise(saved))
    close()
  }
  async function takeOther() {
    if (!taken) return
    if (!('hidden' in taken)) onAdd(taken)
    else if (await run(() => backend.saveOwnExercise(uid, { ...taken, hidden: false }))) onAdd(asExercise(taken))
    else return
    close()
  }
  async function hide() {
    const own = ownExercises.find((e) => e.id === base.id)
    if (own && await run(() => backend.saveOwnExercise(uid, { ...own, hidden: true }))) close()
  }

  return (
    <dialog ref={dialog} className={dialogCss.dialog} aria-labelledby={titleId} onClose={onClose}>
      <div className={dialogCss.content}>
        <div className={dialogCss.top}>
          <h2 id={titleId} className="grow">{exercise ? 'Edit your exercise' : 'Make your own exercise'}</h2>
          <button className="square" aria-label="Close" onClick={close}><Icon name="close" /></button>
        </div>
        <form className={css.form} noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
          <label className="field">
            Name
            <input autoFocus maxLength={MAX_NAME} autoComplete="off" placeholder="Sled drag" value={form.name} onChange={(e) => change({ name: e.target.value })} />
          </label>
          <Options label="Main muscle" options={MUSCLES.map((m) => [m, m] as const)} value={form.muscle} onChange={(muscle) => change({ muscle })} />
          <Options label="Done with" options={EQUIPMENT.map((e) => [e, e] as const)} value={form.equipment} onChange={(equipment) => change({ equipment, weighted: equipment !== 'Body weight' })} />
          <Options label="How heavy" options={[[true, 'With weight'], [false, 'Body weight only']] as const} value={form.weighted} onChange={(weighted) => change({ weighted })} />
          <Options label="Count in" options={[['reps', 'Reps'], ['seconds', 'Seconds']] as const} value={form.unit} onChange={(unit) => change({ unit })} />
          {form.weighted && (
            <div className="field">
              <label htmlFor={id}>Weight step</label>
              <div className={css.step}>
                <input id={id} className="num" inputMode="decimal" autoComplete="off" maxLength={5} aria-describedby={`${id}-hint`} placeholder={kg(usualStep(form))} value={form.step} onChange={(e) => change({ step: e.target.value })} />
                <span>kg</span>
              </div>
              <p className="hint" id={`${id}-hint`}>This much is added each time the weight goes up. Leave it empty for {kg(usualStep(form))} kg.</p>
            </div>
          )}

          {error && <p className="error" role="alert">{error}</p>}
          {taken && (
            <div className={css.problem} role="alert">
              <p className="error">{'hidden' in taken && taken.hidden ? `You had ${taken.name} before and removed it from the list.` : `There already is an exercise called ${taken.name}.`}</p>
              {!exercise && <button type="button" className="secondary" disabled={busy} onClick={() => void takeOther()}>{'hidden' in taken && taken.hidden ? 'Bring it back and add it' : 'Add that one'}</button>}
            </div>
          )}
          <div className={css.actions}>
            <button className="primary" disabled={busy}>{exercise ? 'Save exercise' : 'Save and add to workout'}</button>
            <button type="button" className="secondary" onClick={close}>Cancel</button>
          </div>
        </form>

        {exercise && (removing ? (
          <div className={css.ask}>
            <p><b>Remove {exercise.name} from the list?</b> You can't choose it for new workouts any more. Workouts that already have it keep it, and so does your progress. To get it back, make an exercise with the same name.</p>
            <div className={css.actions}>
              <button className="secondary" disabled={busy} onClick={() => void hide()}>Yes, remove it</button>
              <button className="secondary" autoFocus onClick={() => setRemoving(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <div className={css.remove}><button className={`link ${css.quiet}`} onClick={() => { setError(null); setRemoving(true) }}>Remove from the list</button></div>
        ))}
      </div>
    </dialog>
  )
}

function Options<T extends string | boolean>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T | ''; onChange: (value: T) => void }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className={css.label}>{label}</p>
      <div className={css.options}>
        {options.map(([option, name]) => <button key={name} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{name}</button>)}
      </div>
    </div>
  )
}
