import type { DateKey, Exercise, WorkoutLog } from '../../types'
import type { AppData } from '../../data/app'
import { MISSES_TO_LOWER, WINS_TO_INCREASE, type Plan, type PlannedExercise } from '../../lib/progression'
import { weightLabel } from '../../lib/format'

/** True when nothing before `date` was lifted or is planned, so the weight is the start weight. */
export const isFirstTime = (plan: Plan, exerciseId: string, date: DateKey) =>
  ![...plan.history(exerciseId), ...plan.upcoming(exerciseId)].some((p) => p.date < date)

/** The weight on a day: what was used if the exercise was started, otherwise the planned one. Null when the user still has to choose a start weight. */
export function weightOn(app: Pick<AppData, 'catalog' | 'settings' | 'plan'>, planned: PlannedExercise, log: WorkoutLog | undefined): number | null {
  const id = planned.exerciseId
  const weight = log?.entries[id]?.weight ?? planned.weight
  if (!app.catalog.get(id)?.weighted) return weight
  // Without a start weight the plan counts up from 0, which says nothing useful.
  const guessed = !log?.entries[id] && !app.settings.startWeights[id] && !app.plan.history(id).length
  return weight === 0 || guessed ? null : weight
}

/** Why the plan has this weight, and what makes it go up. Follows next() and record() in progression.ts. */
export function weightReason(planned: PlannedExercise, exercise: Exercise | undefined, { first, certain }: {
  first: boolean
  /** False when unfinished workouts come before this one, so the weight is a forecast. */
  certain: boolean
}): string {
  if (!exercise) return 'This exercise is no longer in the catalog, so its weight stays the same.'
  if (!exercise.weighted && planned.weight === 0) return 'Body weight exercises do not go up by themselves. When this gets easy, add weight yourself.'

  const hold = exercise.unit === 'seconds'
  const goal = hold ? 'hold every set for the full time' : 'finish every rep'
  const lowered = planned.lowered && `${planned.lowered.by} kg less, because ${planned.lowered.why === 'break' ? 'you did not do this exercise for more than 3 weeks' : `you missed reps ${MISSES_TO_LOWER} times in a row. A lighter start helps you get past it`}.`
  const start = lowered ?? (!planned.increase
    ? first ? 'This is your start weight.' : 'Same weight as last time.'
    : certain
      ? `Up ${weightLabel(planned.increase)}, because you ${hold ? 'held every set for the full time' : 'finished every rep'} ${WINS_TO_INCREASE} times in a row.`
      : `Up ${weightLabel(planned.increase)}, if you ${goal} until then.`)

  const after = WINS_TO_INCREASE - planned.wins - 1
  const when = after === 0 ? 'this time' : after === 1 ? 'in this workout and the next one' : `in this workout and the next ${after}`
  return `${start} ${goal[0]!.toUpperCase()}${goal.slice(1)} ${when}, and you move up to ${weightLabel(planned.weight + exercise.step)}.`
}

/** "Heaviest weight and strongest set": what was better than ever before. */
export function recordLabel(kinds: readonly ('weight' | 'oneRepMax' | 'reps')[], unit: Exercise['unit'] = 'reps') {
  const labels = { weight: 'heaviest weight', oneRepMax: 'strongest set', reps: unit === 'seconds' ? 'longest hold' : 'most reps' }
  const text = kinds.map((k) => labels[k]).join(' and ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
