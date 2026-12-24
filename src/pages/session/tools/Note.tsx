import { useEffect, useRef, useState } from 'react'
import { useAction } from '../../../components/useAction'
import { useApp } from '../../../data/app'
import { withChoice } from './choices'
import css from './Tools.module.css'

const MAX = 300

/** The note someone keeps with an exercise. It shows up every time, and nobody else can see it. */
export function Note({ exerciseId }: { exerciseId: string }) {
  const note = useApp().settings.notes[exerciseId]
  const [editing, setEditing] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !editing) button.current?.focus()
    wasEditing.current = editing
  }, [editing])
  if (editing) return <NoteEditor exerciseId={exerciseId} onDone={() => setEditing(false)} />
  return note
    ? <button ref={button} className={css.note} onClick={() => setEditing(true)}><span>{note}</span><span className="accent small">Edit note</span></button>
    : <button ref={button} className="link" onClick={() => setEditing(true)}>Add a note</button>
}

export function NoteEditor({ exerciseId, onDone }: { exerciseId: string; onDone: () => void }) {
  const { uid, backend, settings } = useApp()
  const saved = settings.notes[exerciseId] ?? ''
  const [text, setText] = useState(saved)
  const save = useAction()
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    field.current?.focus()
    field.current?.setSelectionRange(MAX, MAX)
  }, [])
  const submit = async () => {
    const note = text.trim()
    if (note === saved || await save.run(() => backend.updateSettings(uid, { notes: withChoice(settings.notes, exerciseId, note || undefined) }))) onDone()
  }
  return (
    <form className={css.editor} onSubmit={(e) => { e.preventDefault(); void submit() }}>
      <label className="field">
        Your note
        <textarea ref={field} rows={4} maxLength={MAX} value={text} placeholder="Seat on 4, feet wide" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDone() } }} />
        <span className="hint">Shown every time you do this exercise. Only you can see it. {text.length > MAX - 50 && <span className="num">{MAX - text.length} characters left.</span>}</span>
      </label>
      {save.error && <p className="error" role="alert">{save.error}</p>}
      <div className="row wrap">
        <button className="secondary" disabled={save.busy}>Save note</button>
        <button type="button" className="link" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}
