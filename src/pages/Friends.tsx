import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { cleanUsername } from '../data/backend'
import { minutesOf } from '../lib/logEdit'
import type { Friendship, Profile } from '../types'
import styles from './Friends.module.css'
import { Field } from './people/Field'
import { agoLabel, byCount, finishedLogs, streakText, workoutsThisWeek } from './people/friendStats'
import { OwnUsername } from './people/OwnUsername'
import { useAllFriendLogs, useFriendships, type FriendLogs } from './people/useFriends'
import { duration } from './schedule/day'

export default function Friends() {
  const { friendships, failed } = useFriendships()
  const list = friendships ?? []
  const friends = list.filter((f) => f.status === 'accepted').map((f) => f.profile).sort((a, b) => a.name.localeCompare(b.name))
  const incoming = list.filter((f) => f.status === 'incoming')
  const outgoing = list.filter((f) => f.status === 'outgoing')
  const logs = useAllFriendLogs(friends)
  if (!friendships) {
    return (
      <>
        <h1>Friends</h1>
        {failed ? <p className="error" role="alert">Your friends could not be loaded. Check your connection and open the page again.</p>
          : <p className="muted" role="status">Loading...</p>}
      </>
    )
  }
  const requests = incoming.length > 0 && (
    <div className="card stack">
      <h2>{incoming.length === 1 ? 'Friend request' : `${incoming.length} friend requests`}</h2>
      {incoming.map((f) => <Request key={f.id} request={f} />)}
    </div>
  )
  const add = <AddFriend outgoing={outgoing} quiet={incoming.length > 0} />
  return (
    <>
      <section className="head">
        <h1>Friends</h1>
        {!friends.length && <p className={`muted ${styles.intro}`}>Train with someone you know. You see how often they work out, and compare your best lifts.</p>}
      </section>
      {friends.length === 0 ? <section className={`stack ${styles.first}`}>{requests}{add}</section> : (
        <section className="two">
          <div className="stack">
            {requests}
            <ul className="rows">{friends.map((f) => <FriendRow key={f.uid} friend={f} logs={logs[f.uid]} />)}</ul>
            <ThisWeek friends={friends} logs={logs} />
          </div>
          {add}
        </section>
      )}
    </>
  )
}

function FriendRow({ friend, logs }: { friend: Profile; logs: FriendLogs }) {
  const { logs: mine, today } = useApp()
  const shared = Array.isArray(logs) ? logs : []
  const last = finishedLogs(shared)[0]
  const minutes = minutesOf(last)
  const count = workoutsThisWeek(shared, today)
  const streak = streakText(shared, mine, today)
  const text = logs === 'failed' ? 'Workouts could not be loaded'
    : logs === undefined ? 'Loading...'
    : logs === null ? 'Does not share progress'
    : last ? `${last.name}, ${agoLabel(last.date, today)}${minutes === undefined ? '' : `, ${duration(minutes)}`}` : 'No workouts yet'
  return (
    <li>
      <Link className={styles.friend} to={`/friends/${friend.uid}`}>
        <Avatar of={friend} />
        <span><b className={styles.name}>{friend.name}</b><span className={`muted ${styles.last}`}>{text}</span>{streak && <span className={styles.last}>{streak}</span>}</span>
        {count > 0 && <span className={styles.count}><b className="num">{count}</b> <span className="muted">this week</span></span>}
        <Icon name="right" />
      </Link>
    </li>
  )
}

/** Workouts since Monday, you next to everyone who shares. */
function ThisWeek({ friends, logs }: { friends: Profile[]; logs: Record<string, FriendLogs> }) {
  const { uid, logs: mine, today } = useApp()
  const sharing = friends.flatMap((f) => {
    const theirs = logs[f.uid]
    return Array.isArray(theirs) ? [{ uid: f.uid, name: f.name, count: workoutsThisWeek(theirs, today) }] : []
  })
  // Waits for everyone, so the order does not jump.
  if (!sharing.length || friends.some((f) => logs[f.uid] === undefined)) return null
  const people = byCount([{ uid, name: 'You', count: workoutsThisWeek(mine, today) }, ...sharing])
  const most = people[0]!.count
  return (
    <div className="card">
      <h2>This week</h2>
      <p className="muted">{most ? 'Workouts done since Monday' : 'Nobody has worked out since Monday. You can be the first.'}</p>
      {most > 0 && (
        <ol className={styles.week}>
          {people.map((p) => (
            <li key={p.uid} className={p.uid === uid ? styles.me : undefined}>
              <b className={styles.name}>{p.name}</b>
              <div className="meter" aria-hidden="true"><i style={{ width: `${(p.count / most) * 100}%` }} /></div>
              <b className="num">{p.count}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function Request({ request: { id, status, profile } }: { request: Friendship }) {
  const { backend, uid } = useApp()
  const { run, busy, error } = useAction()
  const remove = () => void run(() => backend.removeFriend(uid, id))
  return (
    <div>
      <div className={`row ${status === 'incoming' ? styles.request : ''}`}>
        <Avatar of={profile} />
        <div className="grow">
          <b>{profile.name}</b>
          <p className="muted">{status === 'incoming' ? `${profile.username} wants to be friends` : 'Waiting for an answer'}</p>
        </div>
        {status === 'outgoing' ? <button className="secondary" disabled={busy} onClick={remove} aria-label={`Withdraw request to ${profile.name}`}>Withdraw</button> : (
          <div className={`row ${styles.answers}`}>
            <button className="primary grow" disabled={busy} onClick={() => void run(() => backend.acceptFriend(uid, id))} aria-label={`Accept ${profile.name}`}>Accept</button>
            <button className="secondary grow" disabled={busy} onClick={remove} aria-label={`Decline ${profile.name}`}>Decline</button>
          </div>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

/** `quiet`: something else on the page is more important than this form. */
function AddFriend({ outgoing, quiet }: { outgoing: Friendship[]; quiet: boolean }) {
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
      <h2>Add a friend</h2>
      <form className={styles.add} noValidate onSubmit={(e) => void submit(e)}>
        <Field label="Their username" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send"
          value={username} error={error} onChange={(e) => { setUsername(e.target.value); setError(null) }} />
        <button className={quiet ? 'secondary' : 'primary'} disabled={busy}>Send request</button>
      </form>
      <p role="status" hidden={!sent}>{sent && `Request sent to ${asked}.`}</p>
      {outgoing.map((f) => <Request key={f.id} request={f} />)}
      <OwnUsername />
    </div>
  )
}
