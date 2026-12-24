import { useEffect, useRef, useState } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { emptyLog } from '../../lib/progression'
import type { WorkoutLog } from '../../types'

/**
 * Today's log, and a way to change it. Each change builds on the one before, even when the saved data has not come back yet.
 * One second after the last change the saved log is shown again, with anything another device did.
 */
export function useTodayLog() {
  const { uid, backend, today, logFor, plan, workout } = useApp()
  const latest = useRef<WorkoutLog | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [draft, setDraft] = useState<WorkoutLog | null>(null)
  const save = useAction()
  useEffect(() => () => clearTimeout(timer.current), [])

  const keep = (log: WorkoutLog | null) => { latest.current = log; setDraft(log) }
  const update = (change: (log: WorkoutLog) => WorkoutLog) => {
    const planned = workout(plan.days.get(today)?.workoutId)
    const base = (latest.current?.date === today ? latest.current : logFor(today)) ?? (planned && emptyLog(today, planned))
    if (!base) return
    const log = change(base)
    keep(log)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => keep(null), 1000)
    void save.run(() => backend.saveLog(uid, log))
  }
  return { log: draft?.date === today ? draft : logFor(today), update, error: save.error }
}
