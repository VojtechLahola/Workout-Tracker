import { useEffect, useRef, useState } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { withTimes } from '../../lib/logEdit'
import { emptyLog } from '../../lib/progression'
import type { DateKey, WorkoutLog } from '../../types'

/**
 * The log of a day, and a way to change it. Each change builds on the one before, even when the saved data has not come back yet.
 * One second after the last change the saved log is shown again, with anything another device did.
 * A day without a log starts from the workout planned for it. Coming days cannot be changed.
 */
export function useLog(date: DateKey) {
  const { uid, backend, today, logFor, plan, workout } = useApp()
  const latest = useRef<WorkoutLog | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [draft, setDraft] = useState<WorkoutLog | null>(null)
  const save = useAction()
  useEffect(() => () => clearTimeout(timer.current), [])

  const keep = (log: WorkoutLog | null) => { latest.current = log; setDraft(log) }
  const update = (change: (log: WorkoutLog) => WorkoutLog) => {
    if (date > today) return
    const planned = workout(plan.days.get(date)?.workoutId)
    const base = (latest.current?.date === date ? latest.current : logFor(date)) ?? (planned && emptyLog(date, planned))
    if (!base) return
    const changed = change(base)
    const log = date === today ? withTimes(base, changed, Date.now()) : changed
    keep(log)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => keep(null), 1000)
    void save.run(() => backend.saveLog(uid, log))
  }
  return { log: draft?.date === date ? draft : logFor(date), update, error: save.error }
}
