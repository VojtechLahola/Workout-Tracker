import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { cleanUsername } from '../data/backend'
import { mondayOf } from '../lib/dates'
import { initial } from '../lib/format'
import type { Friendship, Profile } from '../types'
import styles from './Friends.module.css'
import { Field } from './people/Field'
import { finishedLogs, whenLabel } from './people/friendStats'
import { useFriendLogs, useFriendships } from './people/useFriends'

export default function Friends() {
  const { friendships, failed } = useFriendships()
  const list = friendships ?? []
  const friends = list.filter((f) => f.status === 'accepted').sort((a, b) => a.profile.name.localeCompare(b.profile.name))
  const incoming = list.filter((f) => f.status === 'incoming')
  const outgoing = list.filter((f) => f.status === 'outgoing')
  return (
    <>
      <h1>Friends</h1>
      <section className="two">
        {friends.length > 0
          ? <ul className={`card ${styles.friends}`}>{friends.map((f) => <FriendRow key={f.id} friend={f.profile} />)}</ul>
          : (
            <div className="card">
              {failed ? <p className="error" role="alert">Your friends could not be loaded. Check your connection and open the page again.</p>
                : !friendships ? <p className="muted" role="status">Loading...</p>
                : <><h2>No friends yet</h2><p className={`muted ${styles.below}`}>Add a friend by username, or send them yours. Then you can see each other's workouts and compare lifts.</p></>}
            </div>
          )}
        <div className="stack">
          <AddFriend outgoing={outgoing} />
          {incoming.length > 0 && (
            <div className="card stack">
              <h2>{incoming.length === 1 ? 'Friend request' : 'Friend requests'}</h2>
              {incoming.map((f) => <Request key={f.id} request={f} />)}
            </div>
          )}
          <OwnUsername />
        </div>
      </section>
    </>
  )
}

function FriendRow({ friend }: { friend: Profile }) {
  const { today } = useApp()
  const { logs, failed } = useFriendLogs(friend)
  const finished = finishedLogs(logs ?? [])
  const last = finished[0]
  const thisWeek = finished.filter((l) => l.date >= mondayOf(today)).length
  const text = failed ? 'Workouts could not be loaded'
    : logs === undefined ? 'Loading...'
    : logs === null ? 'Does not share progress'
    : last ? `${last.name}, ${whenLabel(last.date, today)}` : 'No workouts yet'
  return (
    <li>
      <Link className={styles.friend} to={`/friends/${friend.uid}`}>
        <span className="avatar" aria-hidden="true">{initial(friend.name)}</span>
        <span className="grow"><b>{friend.name}</b><br /><span className="muted">{text}</span></span>
        {last && <span className={`muted ${styles.count}`}>{thisWeek || 'None'} this week</span>}
      </Link>
    </li>
  )
}

function Request({ request: { id, status, profile } }: { request: Friendship }) {
  const { backend, uid } = useApp()
  const { run, busy, error } = useAction()
  const remove = () => void run(() => backend.removeFriend(uid, id))
  return (
    <div className={styles.request}>
      <div className="row">
        <span className="avatar" aria-hidden="true">{initial(profile.name)}</span>
        <div className="grow">
          <b>{profile.name}</b>
          <p className="muted">{status === 'incoming' ? `${profile.username} wants to be friends` : 'Waiting for an answer'}</p>
        </div>
        {status === 'outgoing' && <button className="secondary" disabled={busy} onClick={remove} aria-label={`Withdraw request to ${profile.name}`}>Withdraw</button>}
      </div>
      {status === 'incoming' && (
        <div className="row">
          <button className="primary grow" disabled={busy} onClick={() => void run(() => backend.acceptFriend(uid, id))} aria-label={`Accept ${profile.name}`}>Accept</button>
          <button className="secondary grow" disabled={busy} onClick={remove} aria-label={`Decline ${profile.name}`}>Decline</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

function AddFriend({ outgoing }: { outgoing: Friendship[] }) {
  const { backend, uid } = useApp()
  const { run, busy, error, setError } = useAction()
  const [username, setUsername] = useState('')
  const [asked, setAsked] = useState('')
  // Asking someone who already asked you makes you friends at once, so look for the request itself.
  const sent = outgoing.some((f) => f.profile.username === asked)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => backend.requestFriend(uid, username))) {
      setAsked(cleanUsername(username))
      setUsername('')
    }
  }
  return (
    <div className="card stack">
      <form className="stack" noValidate onSubmit={(e) => void submit(e)}>
        <h2>Add a friend</h2>
        <Field label="Username" hint="Your friend finds it on their Friends page." autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={username} error={error} onChange={(e) => { setUsername(e.target.value); setError(null) }} />
        <button className="primary" disabled={busy}>Send request</button>
      </form>
      <p role="status" hidden={!sent}>{sent && `Request sent to ${asked}.`}</p>
      {outgoing.map((f) => <Request key={f.id} request={f} />)}
    </div>
  )
}

function OwnUsername() {
  const { username } = useApp().profile
  const [message, setMessage] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(username)
      setMessage('Copied.')
    } catch {
      setMessage('Copying is blocked here. Select the username and copy it yourself.')
    }
  }
  return (
    <div className="card">
      <h2>Your username</h2>
      <p className={`muted ${styles.below}`}>Send it to friends so they can add you.</p>
      <div className={`row ${styles.own}`}>
        <b className="grow">{username}</b>
        <button className="secondary" onClick={() => void copy()} aria-label="Copy username">Copy</button>
      </div>
      <p className="muted" role="status">{message}</p>
    </div>
  )
}
