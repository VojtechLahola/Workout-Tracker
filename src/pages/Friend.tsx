import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { LineChart } from '../components/LineChart'
import { useAction } from '../components/useAction'
import { useApp } from '../data/app'
import { monthName } from '../lib/dates'
import { kg, plural, weightLabel } from '../lib/format'
import { minutesOf } from '../lib/logEdit'
import { liftHistory, type WeightPoint } from '../lib/progression'
import type { Profile, WorkoutLog } from '../types'
import styles from './Friend.module.css'
import { Confirm } from './people/Confirm'
import { compareLifts, finishedLogs, heaviestLifts, isOwn, setsText, startFromLog, streakText, whenLabel, type Lift } from './people/friendStats'
import { useFriendLogs, useFriendships } from './people/useFriends'
import { duration } from './schedule/day'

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
        <Back to="/friends">Friends</Back>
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
  const { logs: mine, today } = useApp()
  const { logs, failed } = useFriendLogs(friend)
  const finished = finishedLogs(logs ?? [])
  const streak = streakText(finished, mine, today)
  const inMonth = (list: WorkoutLog[]) => list.filter((l) => l.date.slice(0, 7) === today.slice(0, 7)).length
  return (
    <>
      <section>
        <Back to="/friends">Friends</Back>
        <div className="row">
          <Avatar of={friend} />
          <div>
            <h1>{friend.name}</h1>
            <p className="muted">{finished.length ? `${plural(inMonth(finished), 'workout')} in ${monthName(today)}, you did ${inMonth(finishedLogs(mine))}` : friend.username}</p>
            {streak && <p>{streak}</p>}
          </div>
        </div>
      </section>
      {finished.length > 0 ? <Comparison friend={friend} logs={finished} /> : (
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
  return (id: string) => isOwn(id) ? 'Their own exercise' : catalog.get(id)?.name ?? 'Unknown exercise'
}

function Comparison({ friend, logs }: { friend: Profile; logs: WorkoutLog[] }) {
  const app = useApp()
  const both = compareLifts(app.logs, logs)
  const others = heaviestLifts(logs).filter((lift) => !isOwn(lift.id) && !both.some((b) => b.id === lift.id)).slice(0, 6)
  return (
    <section className="two">
      {both.length > 0 ? <BestLifts friend={friend} logs={logs} lifts={both} /> : (
        <div className="card">
          <h2>Nothing to compare yet</h2>
          <p className={`muted ${styles.below}`}>When you have both done the same exercise with a weight, your best lifts stand side by side here.</p>
          <Link className="link" to="/schedule">Open your schedule</Link>
        </div>
      )}
      <div className="stack">
        {others.length > 0 && <OtherLifts title={both.length ? `Only ${friend.name} did` : `Best lifts of ${friend.name}`} lifts={others} />}
        <RecentWorkouts friend={friend} logs={logs} />
      </div>
    </section>
  )
}

const RECENT = 5

/** The last workouts. Each one opens to show its sets, and can be copied. */
function RecentWorkouts({ friend, logs }: { friend: Profile; logs: WorkoutLog[] }) {
  const { today } = useApp()
  const [open, setOpen] = useState<string | null>(null)
  const [count, setCount] = useState(RECENT)
  return (
    <div className={`card ${styles.recent}`}>
      <h2 className={styles.title}>Recent workouts</h2>
      <ul className={styles.lifts}>
        {logs.slice(0, count).map((log) => {
          const minutes = minutesOf(log)
          return (
            <li key={log.date}>
              <button className={styles.workout} aria-expanded={open === log.date} onClick={() => setOpen(open === log.date ? null : log.date)}>
                <Icon name={open === log.date ? 'up' : 'down'} />
                <span><b>{log.name}</b><span className={`muted ${styles.when}`}>{whenLabel(log.date, today)}{minutes !== undefined && `, ${duration(minutes)}`}</span></span>
              </button>
              {open === log.date && <WorkoutSets friend={friend} log={log} />}
            </li>
          )
        })}
      </ul>
      {logs.length > count && <button className="link" onClick={() => setCount(count + 10)}>Show more</button>}
    </div>
  )
}

function WorkoutSets({ friend, log }: { friend: Profile; log: WorkoutLog }) {
  const { catalog } = useApp()
  const exerciseName = useExerciseName()
  const start = startFromLog(log, friend.name, catalog)
  const left = log.items.length - start.items.length
  return (
    <div className={styles.sets}>
      <ul>
        {log.items.map(({ exerciseId: id }) => (
          <li key={id}><span>{exerciseName(id)}</span><span className="muted">{setsText(log.entries[id], catalog.get(id)?.unit) || 'Not done'}</span></li>
        ))}
      </ul>
      {start.items.length > 0 && <Link className="secondary" to="/build" state={{ start }}>Copy this workout</Link>}
      {left > 0 && <p className="muted small">{start.items.length ? `The copy leaves out ${plural(left, 'exercise')} that only ${friend.name} has.` : `This workout cannot be copied. Only ${friend.name} has its exercises.`}</p>}
    </div>
  )
}

const SHOWN = 8

/** Best lifts side by side. Each one opens the graph of both people below it. */
function BestLifts({ friend, logs, lifts }: { friend: Profile; logs: WorkoutLog[]; lifts: { id: string; me: number; them: number }[] }) {
  const exerciseName = useExerciseName()
  // On a phone the numbers come first. A larger screen has room for a graph from the start.
  const [open, setOpen] = useState(lifts.length === 1 || window.innerWidth > 820 ? lifts[0]!.id : null)
  const [all, setAll] = useState(false)
  const weight = (mine: number, other: number) => <span className={`num ${mine >= other ? styles.ahead : 'muted'}`}>{weightLabel(mine)}</span>
  return (
    <div className={`card ${styles.best}`}>
      <h2>Best lifts</h2>
      <p className="muted">Choose one to see both graphs.</p>
      <div className={`muted ${styles.columns}`} aria-hidden="true"><span /><span>You</span><span>{friend.name}</span></div>
      <ul className={styles.lifts}>
        {(all ? lifts : lifts.slice(0, SHOWN)).map(({ id, me, them }) => (
          <li key={id}>
            <button className={styles.lift} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}
              aria-label={`${exerciseName(id)}, you ${weightLabel(me)}, ${friend.name} ${weightLabel(them)}`}>
              <span className={styles.exercise}><Icon name={open === id ? 'up' : 'down'} /><b>{exerciseName(id)}</b></span>
              {weight(me, them)}
              {weight(them, me)}
            </button>
            {open === id && <Graph id={id} friend={friend} logs={logs} />}
          </li>
        ))}
      </ul>
      {!all && lifts.length > SHOWN && <button className="link" onClick={() => setAll(true)}>Show all {lifts.length} exercises</button>}
    </div>
  )
}

const change = (lifts: WeightPoint[]) => `from ${kg(lifts[0]!.weight)} to ${kg(lifts.at(-1)!.weight)} kg`
const points = (lifts: WeightPoint[]) => lifts.map((l) => ({ date: l.date, value: l.weight }))

function Graph({ id, friend, logs }: { id: string; friend: Profile; logs: WorkoutLog[] }) {
  const exerciseName = useExerciseName()
  const mine = liftHistory(useApp().logs, id)
  const theirs = liftHistory(logs, id)
  return (
    <div className={styles.graph}>
      <LineChart
        label={`${exerciseName(id)}. You went ${change(mine)}, ${friend.name} ${change(theirs)}.`}
        series={[{ name: 'You', points: points(mine), tone: 'accent' }, { name: friend.name, points: points(theirs), tone: 'muted' }]}
      />
    </div>
  )
}

function OtherLifts({ title, lifts }: { title: string; lifts: Lift[] }) {
  const exerciseName = useExerciseName()
  return (
    <div className={`card ${styles.facts}`}>
      <h2 className={styles.title}>{title}</h2>
      {lifts.map(({ id, weight }) => <p className="kv" key={id}><span>{exerciseName(id)}</span><b className={`num ${styles.value}`}>{weightLabel(weight)}</b></p>)}
    </div>
  )
}
