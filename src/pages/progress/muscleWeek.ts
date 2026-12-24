import { addDays, mondayOf } from '../../lib/dates'
import type { Plan } from '../../lib/progression'
import type { DateKey, Exercise, Muscle, WorkoutLog } from '../../types'

const MUSCLES: (Muscle | 'Other')[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body', 'Other']

export interface MuscleSets {
  muscle: Muscle | 'Other'
  /** Finished sets this week. */
  done: number
  /** Planned sets that are left this week, today included. */
  toCome: number
  /** Finished sets in the whole week before. */
  lastWeek: number
}

/** Sets for each muscle this week, always in the same order. Muscles without any sets are left out. */
export function muscleWeek(logs: readonly WorkoutLog[], plan: Plan, catalog: ReadonlyMap<string, Exercise>, today: DateKey): MuscleSets[] {
  const monday = mondayOf(today)
  const rows = new Map(MUSCLES.map((muscle) => [muscle, { muscle, done: 0, toCome: 0, lastWeek: 0 }]))
  const add = (id: string, key: 'done' | 'toCome' | 'lastWeek', sets: number) => { rows.get(catalog.get(id)?.muscle ?? 'Other')![key] += sets }

  for (const log of logs) {
    if (log.date > today || log.date < addDays(monday, -7)) continue
    for (const [id, entry] of Object.entries(log.entries)) add(id, log.date < monday ? 'lastWeek' : 'done', entry.sets.filter((s) => s.done).length)
  }
  const started = logs.find((l) => l.date === today)
  for (const day of plan.days.values()) {
    if (day.past || day.date >= addDays(monday, 7)) continue
    for (const { exerciseId: id, sets } of day.exercises) {
      const entry = day.date === today ? started?.entries[id] : undefined
      add(id, 'toCome', entry ? entry.sets.filter((s) => !s.done).length : sets)
    }
  }
  return [...rows.values()].filter((r) => r.done + r.toCome + r.lastWeek > 0)
}
