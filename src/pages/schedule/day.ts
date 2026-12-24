import type { Exercise, Workout, WorkoutLog } from '../../types'
import { emptyLog, setWeight, type Plan, type PlannedDay } from '../../lib/progression'

/** The most exercises firestore.rules allows in one log. */
const MAX_ITEMS = 40

/** True once a set is ticked off. */
export const isStarted = (log: WorkoutLog | undefined): log is WorkoutLog =>
  !!log && Object.values(log.entries).some((e) => e.sets.some((s) => s.done))

/** A rough time: 2.5 minutes for a set with its rest, and 1 minute to get each exercise ready. Rounded to 5 minutes. */
export const aboutMinutes = (sets: number, exercises: number) => Math.max(5, Math.round((sets * 2.5 + exercises) / 5) * 5)

/** "45 min", "1 h" or "1 h 15 min". The spaces do not break, so it stays on one line. */
export const duration = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ').replaceAll(' ', '\u00a0')
/** "about 1 h 15 min" */
export const aboutTime = (sets: number, exercises: number) => `about\u00a0${duration(aboutMinutes(sets, exercises))}`

/** Counts what is planned and what is finished on a day. */
export function dayStats(day: PlannedDay, log: WorkoutLog | undefined, catalog: ReadonlyMap<string, Exercise>) {
  let sets = 0, setsDone = 0, lifted = 0
  for (const e of day.exercises) {
    const entry = log?.entries[e.exerciseId]
    const done = entry?.sets.filter((s) => s.done) ?? []
    sets += entry?.sets.length || e.sets
    setsDone += done.length
    // Seconds are not reps, so holds do not count for the total weight.
    if (entry && catalog.get(e.exerciseId)?.unit !== 'seconds') lifted += done.reduce((sum, s) => sum + s.reps * setWeight(entry, s), 0)
  }
  return { sets, setsDone, lifted, exercises: day.exercises.length, exercisesDone: day.exercises.filter((e) => e.done).length }
}

/** What the exercises of a day do the next time they are planned, for the ones that get another weight. */
export function nextChanges(plan: Plan, day: PlannedDay) {
  const next = day.exercises.flatMap(({ exerciseId }) => {
    const found = plan.upcoming(exerciseId).find((p) => p.date > day.date)
    return found ? [{ exerciseId, ...found }] : []
  })
  return { up: next.filter((n) => !n.lowered && n.increase > 0), down: next.filter((n) => n.lowered), any: next.length > 0 }
}

/** How far back a workout that was not logged can still be added. */
export const LOG_BACK_DAYS = 60
/** The id that workouts without a plan have in their log. */
export const FREESTYLE = 'freestyle'
/** A workout that starts with one exercise. The rest is added while training. */
export const freestyle = (exercise: Exercise): Pick<Workout, 'id' | 'name' | 'items'> => ({
  id: FREESTYLE, name: 'Freestyle workout', items: [{ exerciseId: exercise.id, sets: 3, reps: exercise.unit === 'seconds' ? 30 : 8 }],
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
