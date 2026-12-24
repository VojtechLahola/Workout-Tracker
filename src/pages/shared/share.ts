import { keepItems } from '../../lib/logEdit'
import { isOwn } from '../build/ownExercise'
import type { Exercise, SharedWorkout, Workout } from '../../types'
import type { Start } from '../workouts/templates'

/** The address of a shared workout. Built from where the site is open now, so it works at any address. */
export const shareUrl = ({ origin, pathname }: Pick<Location, 'origin' | 'pathname'>, id: string) => `${origin}${pathname}#/shared/${id}`

/** The workout as others get it. They can not open exercises that someone made for themselves, so those are left out. */
export const shareable = (workout: Workout): Workout => ({ ...workout, items: keepItems(workout.items, (i) => !isOwn(i.exerciseId)) })

/** False when the workout was changed after it was shared, so others see an older version. */
export function isUpToDate(shared: SharedWorkout, workout: Workout) {
  const { name, items } = shareable(workout)
  return shared.name === name && shared.items.length === items.length && items.every((item, i) => {
    const old = shared.items[i]!
    return old.exerciseId === item.exerciseId && old.sets === item.sets && old.reps === item.reps && !old.withNext === !item.withNext
  })
}

const MAX_NAME = 30
/** Fills in the Build page. Exercises that the catalog does not have are left out. */
export const startFromShared = ({ by, name, items }: SharedWorkout, catalog: ReadonlyMap<string, Exercise>): Start => ({
  from: `${name} by ${by}`, name: name.slice(0, MAX_NAME).trim(), items: keepItems(items, (i) => catalog.has(i.exerciseId)),
})

// A visitor who leaves to log in or sign up comes back to the workout they were looking at. Only for this tab.
const KEY = 'nextload-shared'
export function rememberShared(id: string) {
  try { sessionStorage.setItem(KEY, id) } catch { /* storage is blocked: they start on their schedule */ }
}
export function rememberedShared(): string | null {
  try { return sessionStorage.getItem(KEY) } catch { return null }
}
export function forgetShared() {
  try { sessionStorage.removeItem(KEY) } catch { /* nothing was stored */ }
}
