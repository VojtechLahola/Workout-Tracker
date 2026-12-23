import type { Exercise, Workout, WorkoutLog } from '../../types'
import { emptyLog, type Plan, type PlannedDay } from '../../lib/progression'

/** The most exercises firestore.rules allows in one log. */
const MAX_ITEMS = 40

/** True once a set is ticked off. */
export const isStarted = (log: WorkoutLog | undefined): log is WorkoutLog =>
  !!log && Object.values(log.entries).some((e) => e.sets.some((s) => s.done))

/** A rough time: 2.5 minutes for a set with its rest, and 1 minute to get each exercise ready. Rounded to 5 minutes. */
export const aboutMinutes = (sets: number, exercises: number) => Math.max(5, Math.round((sets * 2.5 + exercises) / 5) * 5)

/** "about 45 min", "about 1 h" or "about 1 h 15 min". The spaces do not break, so it stays on one line. */
export function aboutTime(sets: number, exercises: number) {
  const minutes = aboutMinutes(sets, exercises)
  const hours = Math.floor(minutes / 60)
  return ['about', hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ').replaceAll(' ', '\u00a0')
}

/** Counts what is planned and what is finished on a day. */
export function dayStats(day: PlannedDay, log: WorkoutLog | undefined, catalog: ReadonlyMap<string, Exercise>) {
  let sets = 0, setsDone = 0, lifted = 0
  for (const e of day.exercises) {
    const entry = log?.entries[e.exerciseId]
    const done = entry?.sets.filter((s) => s.done) ?? []
    sets += entry?.sets.length || e.sets
    setsDone += done.length
    // Seconds are not reps, so holds do not count for the total weight.
    if (entry && catalog.get(e.exerciseId)?.unit !== 'seconds') lifted += done.reduce((sum, s) => sum + s.reps * entry.weight, 0)
  }
  return { sets, setsDone, lifted, exercises: day.exercises.length, exercisesDone: day.exercises.filter((e) => e.done).length }
}

/** Where to go on: an exercise with only some sets done comes first, then the first one that is not finished. */
export function continueWith(day: PlannedDay, log: WorkoutLog | undefined) {
  const open = day.exercises.filter((e) => !e.done)
  return open.find((e) => log?.entries[e.exerciseId]?.sets.some((s) => s.done)) ?? open[0]
}

/** The exercises of a day that get a higher weight the next time they are planned. */
export const goingUp = (plan: Plan, day: PlannedDay) =>
  day.exercises.flatMap(({ exerciseId }) => {
    const next = plan.upcoming(exerciseId).find((p) => p.date > day.date)
    return next?.increase ? [{ exerciseId, ...next }] : []
  })

const missingFrom = (log: WorkoutLog, workout: Workout) => workout.items.filter((i) => !log.items.some((x) => x.exerciseId === i.exerciseId))

/**
 * Today's log after choosing a workout, or null when that changes nothing or does not fit.
 * A log with finished sets is never replaced: the new exercises are added to it.
 */
export function chooseToday(workout: Workout, today: PlannedDay | undefined, log: WorkoutLog | undefined, date: string): WorkoutLog | null {
  if (!isStarted(log)) return workout.items.length && workout.id !== today?.workoutId ? emptyLog(date, workout) : null
  const extra = missingFrom(log, workout)
  if (!extra.length || log.items.length + extra.length > MAX_ITEMS) return null
  const name = `${log.name} and ${workout.name}`
  return { ...log, name: name.length <= 60 ? name : log.name, items: [...log.items, ...extra] }
}
