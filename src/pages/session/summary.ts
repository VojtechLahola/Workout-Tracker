import type { AppData } from '../../data/app'
import { minutesOf } from '../../lib/logEdit'
import { setWeight } from '../../lib/progression'
import { bestsOf, newRecords } from '../../lib/records'
import type { DateKey } from '../../types'

export interface SessionSummary {
  /** Unknown when the workout was filled in later. */
  minutes?: number
  sets: number
  setsDone: number
  /** Kilograms times reps of every finished set. Holds have no reps, so they do not count. */
  lifted: number
  records: { exerciseId: string; kinds: ReturnType<typeof newRecords> }[]
}

/** What a day adds up to. Pass the log when you have a newer one than the app. */
export function sessionSummary(app: Pick<AppData, 'plan' | 'logs' | 'catalog' | 'logFor'>, date: DateKey, log = app.logFor(date)): SessionSummary {
  const items = log?.items ?? app.plan.days.get(date)?.exercises ?? []
  const minutes = minutesOf(log)
  const summary: SessionSummary = { ...(minutes && { minutes }), sets: 0, setsDone: 0, lifted: 0, records: [] }
  const bests = log && bestsOf(app.logs, date)
  for (const { exerciseId, sets } of items) {
    const entry = log?.entries[exerciseId]
    const done = entry?.sets.filter((s) => s.done) ?? []
    summary.sets += entry?.sets.length ?? sets
    summary.setsDone += done.length
    if (entry && app.catalog.get(exerciseId)?.unit !== 'seconds') summary.lifted += done.reduce((sum, s) => sum + s.reps * setWeight(entry, s), 0)
    // A hold in seconds says nothing about the most weight for one rep.
    const kinds = newRecords(bests?.get(exerciseId), entry).filter((kind) => kind !== 'oneRepMax' || app.catalog.get(exerciseId)?.unit !== 'seconds')
    if (kinds.length) summary.records.push({ exerciseId, kinds })
  }
  return summary
}
