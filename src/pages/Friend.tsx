import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { LineChart } from '../components/LineChart'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { monthName } from '../lib/dates'
import { initial, kg, plural, weightLabel } from '../lib/format'
import { bestLifts, liftHistory, type WeightPoint } from '../lib/progression'
import type { Profile, WorkoutLog } from '../types'
import styles from './Friend.module.css'
import { Confirm } from './people/Confirm'
import { commonExercises, finishedLogs, whenLabel } from './people/friendStats'
import { useFriendLogs, useFriendships } from './people/useFriends'

const Back = () => <Link className="link" to="/friends">Back to friends</Link>

export default function Friend() {
  const { uid } = useParams()
  const app = useApp()
  const { friendships, failed } = useFriendships()
  const removal = useAction()
  const [removing, setRemoving] = useState(false)
  const friendship = friendships?.find((f) => f.profile.uid === uid && f.status === 'accepted')

  if (!friendship) {
    if (removing) return <Navigate to="/friends" replace />
    if (!friendships && !failed) return <p className="muted" role="status">Loading...</p>
    return (
      <section>
        <Back />
        <h1>{failed ? 'Friend not loaded' : 'Not in your friends'}</h1>
        <p className={`muted ${styles.below}`}>{failed ? 'Check your connection and open the page again.' : 'You can only see the progress of people who are your friends.'}</p>
      </section>
    )
  }

  const { id, profile } = friendship
  const remove = async () => {
    setRemoving(true)
    if (!await removal.run(() => app.backend.removeFriend(app.uid, id))) setRemoving(false)
  }
  return (
    <>
      <FriendProgress key={profile.uid} friend={profile} />
      <Confirm label="Remove friend" title={`Remove ${profile.name}?`} text="You will no longer see each other's progress. You can send a new request later."
        busy={removal.busy} error={removal.error} onConfirm={() => void remove()} />
    </>
  )
}

function FriendProgress({ friend }: { friend: Profile }) {
  const { today } = useApp()
  const { logs, failed } = useFriendLogs(friend)
  const finished = finishedLogs(logs ?? [])
  const thisMonth = finished.filter((l) => l.date.slice(0, 7) === today.slice(0, 7)).length
  return (
    <>
      <section>
        <Back />
        <div className="row">
          <span className="avatar" aria-hidden="true">{initial(friend.name)}</span>
          <div>
            <h1>{friend.name}</h1>
            <p className="muted">{logs ? `${plural(thisMonth, 'workout')} in ${monthName(today)}` : friend.username}</p>
          </div>
        </div>
      </section>
      {finished.length > 0 ? <><Comparison friend={friend} logs={finished} /><Lifts logs={finished} /></> : (
        <section className="card">
          {failed ? <p className="error" role="alert">The workouts could not be loaded. Check your connection and open the page again.</p>
            : logs === undefined ? <p className="muted" role="status">Loading...</p>
            : logs === null ? <><h2>Progress is private</h2><p className={`muted ${styles.below}`}>{friend.name} does not share progress with friends.</p></>
            : <><h2>No workouts yet</h2><p className={`muted ${styles.below}`}>Finished workouts of {friend.name} show up here.</p></>}
        </section>
      )}
    </>
  )
}

const useExerciseName = () => {
  const { catalog } = useApp()
  return (id: string) => catalog.get(id)?.name ?? 'Unknown exercise'
}
const change = (lifts: WeightPoint[]) => `from ${kg(lifts[0]!.weight)} to ${kg(lifts.at(-1)!.weight)} kg`
const points = (lifts: WeightPoint[]) => lifts.map((l) => ({ date: l.date, value: l.weight }))

function Comparison({ friend, logs }: { friend: Profile; logs: WorkoutLog[] }) {
  const app = useApp()
  const exerciseName = useExerciseName()
  const [picked, setPicked] = useState<string>()
  const common = commonExercises(app.logs, logs)
  const id = picked && common.includes(picked) ? picked : common[0]
  if (!id) {
    return (
      <section className="card">
        <h2>Nothing to compare yet</h2>
        <p className={`muted ${styles.below}`}>When you have both finished the same exercise with a weight, you see your progress side by side here.</p>
        <Link className="link" to="/schedule">Open your schedule</Link>
      </section>
    )
  }
  const mine = liftHistory(app.logs, id)
  const theirs = liftHistory(logs, id)
  return (
    <section className="card stack">
      <div className={`row wrap ${styles.chartHead}`}>
        <div>
          <h2>{exerciseName(id)}</h2>
          <p className="muted">Weight in each workout</p>
        </div>
        {common.length > 1 && (
          <select aria-label="Exercise to compare" value={id} onChange={(e) => setPicked(e.target.value)}>
            {common.map((x) => <option key={x} value={x}>{exerciseName(x)}</option>)}
          </select>
        )}
      </div>
      <LineChart
        label={`${exerciseName(id)}. You went ${change(mine)}, ${friend.name} ${change(theirs)}.`}
        series={[{ name: 'You', points: points(mine), tone: 'accent' }, { name: friend.name, points: points(theirs), tone: 'muted' }]}
      />
    </section>
  )
}

function Lifts({ logs }: { logs: WorkoutLog[] }) {
  const { today } = useApp()
  const exerciseName = useExerciseName()
  const best = [...bestLifts(logs)].sort((a, b) => b[1] - a[1]).slice(0, 6)
  return (
    <section className="halves">
      <div className="card">
        <h2 className={styles.title}>Best lifts</h2>
        {best.map(([id, weight]) => <p className="kv" key={id}><span>{exerciseName(id)}</span><b className={styles.value}>{weightLabel(weight)}</b></p>)}
      </div>
      <div className="card">
        <h2 className={styles.title}>Recent workouts</h2>
        {logs.slice(0, 6).map((l) => <p className="kv" key={l.date}><b>{l.name}</b><span className={`muted ${styles.value}`}>{whenLabel(l.date, today)}</span></p>)}
      </div>
    </section>
  )
}
