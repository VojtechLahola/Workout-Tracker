import { pictureUrl } from '../lib/catalog'
import type { Exercise, Workout, WorkoutLog } from '../types'

/** Logs that count as recent: exercises added to one of these days only. */
const RECENT = 10

/** Pictures of the exercises someone trains, so they can be there without a connection. */
export function ownPictures(workouts: readonly Workout[], logs: readonly WorkoutLog[], catalog: ReadonlyMap<string, Exercise>): string[] {
  const ids = new Set([...workouts, ...logs.slice(-RECENT)].flatMap((w) => w.items.map((i) => i.exerciseId)))
  return [...ids].flatMap((id) => {
    const exercise = catalog.get(id)
    if (!exercise || exercise.own) return []
    return exercise.poses === 2 ? [pictureUrl(id), pictureUrl(id, 'start')] : [pictureUrl(id)]
  })
}
