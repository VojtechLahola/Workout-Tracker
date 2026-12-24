import type { WorkoutItem } from '../../types'

export interface ProgramWorkout {
  name: string
  items: WorkoutItem[]
}
export interface Program {
  id: string
  name: string
  /** What it is, in one line. */
  about: string
  forWho: string
  where: 'gym' | 'home'
  /** Exercise that stands for it in the list. */
  picture: string
  /** One for each training day, in the order of the week. */
  workouts: ProgramWorkout[]
  /** Good days for it, 0 is Monday. As many as there are workouts. */
  days: number[]
  /** Every workout trains the whole body, so a rest day in between matters. */
  restBetween?: true
}

const item = (exerciseId: string, sets: number, reps: number): WorkoutItem => ({ exerciseId, sets, reps })
/** Two exercises done in turns. */
const superset = (first: WorkoutItem, second: WorkoutItem): WorkoutItem[] => [{ ...first, withNext: true }, second]

/**
 * Our own plans, made from common training knowledge. Every id must be in public/exercises/catalog.json.
 * An exercise that comes back in the same plan has the same reps, because it also has one weight.
 */
export const PROGRAMS: Program[] = [
  {
    id: 'full-body-2', picture: 'deadlift', name: 'Full body, 2 days', about: 'Your whole body, twice a week', where: 'gym', days: [0, 3], restBetween: true,
    forWho: 'For a busy week, or to start again after a break.',
    workouts: [
      { name: 'Full body A', items: [item('squat', 3, 8), item('bench-press', 3, 8), item('barbell-row', 3, 8), item('dumbbell-shoulder-press', 3, 10), item('leg-curl', 3, 12), item('plank', 3, 40)] },
      { name: 'Full body B', items: [item('deadlift', 3, 5), item('incline-db-press', 3, 10), item('lat-pulldown', 3, 10), item('leg-press', 3, 12), ...superset(item('lateral-raise', 3, 12), item('bicep-curl', 3, 12))] },
    ],
  },
  {
    id: 'full-body-3', picture: 'squat', name: 'Full body, 3 days', about: 'Short workouts for the whole body', where: 'gym', days: [0, 2, 4], restBetween: true,
    forWho: 'For your first months in the gym. You practice the main lifts often.',
    workouts: [
      { name: 'Full body A', items: [item('squat', 3, 8), item('bench-press', 3, 8), item('seated-cable-row', 3, 10), item('lateral-raise', 3, 15), item('plank', 3, 30)] },
      { name: 'Full body B', items: [item('romanian-deadlift', 3, 10), item('ohp', 3, 8), item('lat-pulldown', 3, 10), item('leg-extension', 3, 12), item('bicep-curl', 3, 12)] },
      { name: 'Full body C', items: [item('leg-press', 3, 10), item('incline-db-press', 3, 10), item('barbell-row', 3, 8), item('leg-curl', 3, 12), item('tricep-pushdown', 3, 12)] },
    ],
  },
  {
    id: 'upper-lower-4', picture: 'barbell-row', name: 'Upper and lower body, 4 days', about: 'Every muscle twice a week', where: 'gym', days: [0, 1, 3, 4],
    forWho: 'For people who know the main lifts and want to do more for each muscle.',
    workouts: [
      { name: 'Upper body A', items: [item('bench-press', 4, 6), item('barbell-row', 4, 6), item('dumbbell-shoulder-press', 3, 10), item('lat-pulldown', 3, 10), ...superset(item('bicep-curl', 3, 12), item('tricep-pushdown', 3, 12))] },
      { name: 'Lower body A', items: [item('squat', 4, 6), item('romanian-deadlift', 3, 8), item('leg-extension', 3, 12), item('standing-calf-raise', 3, 12), item('plank', 3, 45)] },
      { name: 'Upper body B', items: [item('ohp', 4, 6), item('close-grip-lat-pulldown', 3, 10), item('incline-db-press', 3, 10), item('seated-cable-row', 3, 10), ...superset(item('hammer-curl', 3, 12), item('overhead-tricep-extension', 3, 12))] },
      { name: 'Lower body B', items: [item('deadlift', 3, 5), item('leg-press', 3, 10), item('leg-curl', 3, 12), item('seated-calf-raise', 3, 15), item('cable-crunch', 3, 15)] },
    ],
  },
  {
    id: 'push-pull-legs-3', picture: 'bench-press', name: 'Push, pull, legs, 3 days', about: 'One part of the body each day', where: 'gym', days: [0, 2, 4],
    forWho: 'For people who like longer workouts with several exercises for the same muscles.',
    workouts: [
      { name: 'Push day', items: [item('bench-press', 4, 8), item('ohp', 3, 8), item('incline-db-press', 3, 10), item('cable-fly', 3, 12), item('lateral-raise', 3, 15), item('tricep-pushdown', 3, 12)] },
      { name: 'Pull day', items: [item('barbell-row', 4, 8), item('lat-pulldown', 3, 10), item('seated-cable-row', 3, 10), item('face-pull', 3, 15), item('bicep-curl', 3, 10), item('hammer-curl', 3, 12)] },
      { name: 'Leg day', items: [item('squat', 4, 8), item('romanian-deadlift', 3, 10), item('leg-press', 3, 12), item('leg-curl', 3, 12), item('standing-calf-raise', 4, 12), item('cable-crunch', 3, 15)] },
    ],
  },
  {
    id: 'push-pull-legs-6', picture: 'ohp', name: 'Push, pull, legs, 6 days', about: 'Six different workouts, one rest day', where: 'gym', days: [0, 1, 2, 3, 4, 5],
    forWho: 'For experienced people who sleep well and have time almost every day.',
    workouts: [
      { name: 'Push day A', items: [item('bench-press', 4, 6), item('dumbbell-shoulder-press', 3, 10), item('cable-fly', 3, 12), item('lateral-raise', 3, 15), item('tricep-pushdown', 3, 12)] },
      { name: 'Pull day A', items: [item('deadlift', 3, 5), item('lat-pulldown', 3, 10), item('seated-cable-row', 3, 10), item('face-pull', 3, 15), item('bicep-curl', 3, 12)] },
      { name: 'Leg day A', items: [item('squat', 4, 6), item('leg-press', 3, 12), item('leg-curl', 3, 12), item('standing-calf-raise', 4, 12), item('plank', 3, 45)] },
      { name: 'Push day B', items: [item('ohp', 4, 6), item('incline-db-press', 3, 10), item('pec-deck', 3, 12), item('lateral-raise', 3, 15), item('overhead-tricep-extension', 3, 12)] },
      { name: 'Pull day B', items: [item('barbell-row', 4, 8), item('close-grip-lat-pulldown', 3, 10), item('chest-supported-db-row', 3, 10), item('rear-delt-fly', 3, 15), item('hammer-curl', 3, 12)] },
      { name: 'Leg day B', items: [item('romanian-deadlift', 3, 8), item('bulgarian-split-squat', 3, 10), item('hip-thrust', 3, 10), item('leg-extension', 3, 12), item('seated-calf-raise', 4, 15)] },
    ],
  },
  {
    id: 'dumbbells-3', picture: 'db-goblet-squat', name: 'Only dumbbells, 3 days', about: 'Whole body, no bench needed', where: 'home', days: [0, 2, 4], restBetween: true,
    forWho: 'For training at home with a few pairs of dumbbells, or one pair you can load.',
    workouts: [
      { name: 'Dumbbells A', items: [item('db-goblet-squat', 3, 10), item('dumbbell-floor-press', 3, 10), item('bent-over-db-row', 3, 10), ...superset(item('lateral-raise', 3, 12), item('bicep-curl', 3, 12))] },
      { name: 'Dumbbells B', items: [item('dumbbell-romanian-deadlift', 3, 10), item('dumbbell-shoulder-press', 3, 10), item('db-lunge', 3, 10), item('dumbbell-reverse-fly', 3, 12), ...superset(item('hammer-curl', 3, 12), item('overhead-tricep-extension', 3, 12))] },
      { name: 'Dumbbells C', items: [item('dumbbell-split-squat', 3, 10), item('dumbbell-floor-press', 3, 10), item('bent-over-db-row', 3, 10), item('dumbbell-calf-raise', 3, 15), item('db-shrug', 3, 12)] },
    ],
  },
  {
    id: 'body-weight-3', picture: 'push-up', name: 'Body weight at home, 3 days', about: 'Whole body, no equipment', where: 'home', days: [0, 2, 4], restBetween: true,
    forWho: 'For anyone who wants to start today, with nothing but some room on the floor.',
    workouts: [
      { name: 'Body weight A', items: [item('bodyweight-squat', 3, 15), item('push-up', 3, 8), item('glute-bridge', 3, 12), item('superman', 3, 12), item('plank', 3, 30)] },
      { name: 'Body weight B', items: [item('bodyweight-reverse-lunge', 3, 10), item('knee-push-ups', 3, 12), item('bird-dog', 3, 10), item('bodyweight-calf-raise', 3, 15), item('side-plank', 3, 20)] },
      { name: 'Body weight C', items: [item('split-squat', 3, 10), item('close-grip-push-ups', 3, 8), item('single-leg-glute-bridge', 3, 10), item('dead-bug', 3, 10), item('wall-sit', 3, 30)] },
    ],
  },
]
