import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Back } from '../components/Back'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { dayMonth, todayKey } from '../lib/dates'
import type { Person } from '../types'
import styles from './Admin.module.css'
import { Field } from './people/Field'

const SHOWN = 50

/** For admins: find people, rename them, block and unblock them. */
export default function Admin() {
  const { admin, backend } = useApp()
  const { run, error } = useAction()
  const [people, setPeople] = useState<Person[] | null>(null)
  const [search, setSearch] = useState('')
  const [onlyBlocked, setOnlyBlocked] = useState(false)
  const [shown, setShown] = useState(SHOWN)

  const load = useCallback(() => run(async () => setPeople(await backend.loadPeople())), [run, backend])
  useEffect(() => { if (admin) void load() }, [admin, load])
  if (!admin) return <Navigate to="/profile" replace />

  const text = search.trim().toLowerCase().replace(/^@/, '')
  const blocked = (people ?? []).filter((p) => p.blocked).length
  const found = (people ?? []).filter((p) => (!onlyBlocked || p.blocked) && `${p.name} ${p.username}`.toLowerCase().includes(text))
  const show = (only: boolean) => { setOnlyBlocked(only); setShown(SHOWN) }
  return (
    <>
      <section className="head">
        <Back to="/profile">Profile</Back>
        <h1>Manage people</h1>
      </section>
      <section className="stack">
        <div className={styles.tools}>
          <Field label="Find someone" type="search" placeholder="Name or username" autoComplete="off" autoCapitalize="none" spellCheck={false}
            value={search} onChange={(e) => { setSearch(e.target.value); setShown(SHOWN) }} />
          {people && (
            <div className="row">
              <button className="chip" aria-pressed={!onlyBlocked} onClick={() => show(false)}>Everyone, {people.length}</button>
              <button className="chip" aria-pressed={onlyBlocked} onClick={() => show(true)}>Blocked, {blocked}</button>
            </div>
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {!people && !error && <p className="muted" role="status">Loading...</p>}
        {people && !found.length && <p className="muted" role="status">{onlyBlocked && !blocked ? 'Nobody is blocked.' : 'Nobody matches.'}</p>}
        {found.length > 0 && (
          <ul className="rows">
            {found.slice(0, shown).map((p) => <PersonRow key={p.uid} person={p} onChanged={load} />)}
          </ul>
        )}
        {found.length > shown && <button className="secondary" onClick={() => setShown(shown + SHOWN)}>Show more</button>}
      </section>
    </>
  )
}

const joined = (time: number) => { const day = todayKey(new Date(time)); return `${dayMonth(day)} ${day.slice(0, 4)}` }

function PersonRow({ person, onChanged }: { person: Person; onChanged: () => Promise<unknown> }) {
  const { backend, uid } = useApp()
  const { run, busy, error, setError } = useAction()
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(person.name)
  const [username, setUsername] = useState(person.username)

  const open = () => { setName(person.name); setUsername(person.username); setError(null); setRenaming(!renaming) }
  const rename = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => backend.renamePerson(person, name, username))) {
      setRenaming(false)
      await onChanged()
    }
  }
  const removePhoto = async () => {
    if (await run(() => backend.setPhoto(person.uid, null))) await onChanged()
  }
  const block = async () => {
    if (await run(() => backend.setBlocked(person.uid, !person.blocked, uid))) await onChanged()
  }
  return (
    <li className={styles.person}>
      <div className={styles.line}>
        <Avatar of={person} />
        <div>
          <p className={styles.name}><b>{person.name}</b>{person.blocked && <span className={`chip ${styles.badge}`}>Blocked</span>}{person.uid === uid && <span className="chip">You</span>}</p>
          <p className="muted small">{person.username}, joined {joined(person.createdAt)}</p>
        </div>
        <div className={styles.actions}>
          <button className="secondary" aria-expanded={renaming} aria-label={`Rename ${person.name}`} onClick={open}>Rename</button>
          {person.photo && person.uid !== uid && (
            <button className="secondary" disabled={busy} aria-label={`Remove the picture of ${person.name}`} onClick={() => void removePhoto()}>Remove picture</button>
          )}
          {person.uid !== uid && (
            <button className="secondary" disabled={busy} aria-label={`${person.blocked ? 'Unblock' : 'Block'} ${person.name}`} onClick={() => void block()}>
              {person.blocked ? 'Unblock' : 'Block'}
            </button>
          )}
        </div>
      </div>
      {renaming && (
        <form className={styles.rename} noValidate onSubmit={(e) => void rename(e)}>
          <Field label="Name" maxLength={30} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
          <Field label="Username" maxLength={20} autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />
          <button className="primary" disabled={busy}>Save</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  )
}
