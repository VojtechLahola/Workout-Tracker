import { useEffect, useState } from 'react'
import { minutesOf } from '../../lib/logEdit'
import type { WorkoutLog } from '../../types'
import { runningTime } from './time'

/** How long the workout runs. When it is finished, how long it took. */
export function Clock({ log, finished }: { log: WorkoutLog | undefined; finished: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  const start = log?.startedAt
  useEffect(() => {
    if (!start || finished) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [start, finished])
  if (finished) {
    const minutes = minutesOf(log)
    return minutes ? <span className="muted num">{minutes} min</span> : null
  }
  const time = start && runningTime(now - start)
  return time ? <span className="num" role="timer" aria-label="Time so far">{time}</span> : null
}
