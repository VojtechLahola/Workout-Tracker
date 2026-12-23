import { isDone, type Plan, type PlannedDay, type PlannedExercise } from '../../lib/progression'
import type { Workout, WorkoutLog } from '../../types'

export interface ComingLift {
  day: PlannedDay
  item: PlannedExercise
}

/** The planned days that still have this exercise to do, soonest first. Optionally in one workout only. */
export function comingLifts(plan: Plan, exerciseId: string, workoutId?: string): ComingLift[] {
  return [...plan.days.values()].flatMap((day) => {
    if (day.past || (workoutId && day.workoutId !== workoutId)) return []
    const item = day.exercises.find((e) => e.exerciseId === exerciseId && !e.done)
    return item ? [{ day, item }] : []
  })
}

/** Workouts in the order they come up. Those without a planned day are last. */
export function byNextDay(plan: Plan, workouts: readonly Workout[]) {
  return workouts
    .map((workout) => ({ workout, next: plan.nextDay(workout.id) }))
    .sort((a, b) => (a.next?.date ?? '9').localeCompare(b.next?.date ?? '9'))
}

/** Exercises that were done before but are in no workout now, last done first. */
export function otherExercises(workouts: readonly Workout[], logs: readonly WorkoutLog[]): string[] {
  const current = new Set(workouts.flatMap((w) => w.items.map((i) => i.exerciseId)))
  const done = [...logs].sort((a, b) => (a.date < b.date ? 1 : -1))
    .flatMap((l) => l.items.map((i) => i.exerciseId).filter((id) => isDone(l.entries[id])))
  return [...new Set(done)].filter((id) => !current.has(id))
}
