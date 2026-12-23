import type { Exercise, Workout, WorkoutItem } from '../../types'

export interface Template {
  name: string
  about: string
  items: WorkoutItem[]
}

const item = (exerciseId: string, sets: number, reps: number): WorkoutItem => ({ exerciseId, sets, reps })

/** Workouts to start from. Every id must be in public/exercises/catalog.json (templates.test.ts checks that). */
export const TEMPLATES: Template[] = [
  { name: 'Full body', about: 'Good for a first plan', items: [item('squat', 3, 8), item('bench-press', 3, 8), item('barbell-row', 3, 8), item('ohp', 3, 8), item('plank', 3, 30)] },
  { name: 'Push day', about: 'Chest, shoulders and triceps', items: [item('bench-press', 3, 8), item('ohp', 3, 8), item('incline-db-press', 3, 10), item('lateral-raise', 3, 12), item('tricep-pushdown', 3, 12)] },
  { name: 'Pull day', about: 'Back and biceps', items: [item('barbell-row', 3, 8), item('lat-pulldown', 3, 10), item('seated-cable-row', 3, 10), item('face-pull', 3, 12), item('bicep-curl', 3, 10)] },
  { name: 'Leg day', about: 'Thighs, glutes and calves', items: [item('leg-press', 3, 10), item('squat', 3, 8), item('romanian-deadlift', 3, 8), item('leg-curl', 3, 12), item('standing-calf-raise', 3, 12)] },
  { name: 'Dumbbells at home', about: 'Only dumbbells, no bench', items: [item('db-goblet-squat', 3, 10), item('dumbbell-floor-press', 3, 10), item('bent-over-db-row', 3, 10), item('dumbbell-shoulder-press', 3, 10), item('dumbbell-romanian-deadlift', 3, 10), item('bicep-curl', 3, 12)] },
  { name: 'No equipment', about: 'Body weight, anywhere', items: [item('push-up', 3, 8), item('bodyweight-squat', 3, 15), item('lunge', 3, 10), item('glute-bridge', 3, 12), item('plank', 3, 30)] },
]

/** What to fill a new workout with. Passed to the Build page as router state: <Link to="/build" state={{ start }}>. */
export interface Start {
  /** Name of the workout it comes from. */
  from: string
  name: string
  items: WorkoutItem[]
}
export const startFromTemplate = ({ name, items }: Template): Start => ({ from: name, name, items })

const MAX_NAME = 30
export const startFromCopy = ({ name, items }: Workout): Start => ({ from: name, name: `${name.slice(0, MAX_NAME - 5).trimEnd()} copy`, items })

export function readStart(state: unknown): Start | null {
  const start = (state as { start?: Start } | null)?.start
  return start && Array.isArray(start.items) ? start : null
}

/** "Chest, shoulders, arms": what a workout trains, most exercises first. */
export function musclesLabel(items: readonly WorkoutItem[], catalog: ReadonlyMap<string, Exercise>) {
  const counts = new Map<string, number>()
  for (const { exerciseId } of items) {
    const muscle = catalog.get(exerciseId)?.muscle
    if (muscle) counts.set(muscle, (counts.get(muscle) ?? 0) + 1)
  }
  const text = [...counts].sort((a, b) => b[1] - a[1]).map(([muscle]) => muscle).join(', ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}
