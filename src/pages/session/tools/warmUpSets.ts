import type { Exercise } from '../../../types'

export interface WarmUpSet {
  weight: number
  reps: number
  /** Nothing on the bar yet. */
  bar: boolean
}

/** What an empty bar weighs in kg. */
const BARS: Record<string, number> = { barbell: 20, 'ez bar': 10, 'trap bar': 20 }
/** Weights that can be loaded are this far apart in kg. */
const GAPS: Record<string, number> = { dumbbell: 2, kettlebell: 4 }
const PARTS = [{ part: 0.5, reps: 8 }, { part: 0.7, reps: 5 }, { part: 0.85, reps: 2 }]
/** Below this a warm-up set is hardly lighter than the exercise itself. */
const LIGHT = 15

/** Two to four lighter sets before the first one. Empty when they make no sense, as for body weight, holds and light weights. */
export function warmUpSets(exercise: Exercise, weight: number): WarmUpSet[] {
  const equipment = exercise.equipment.toLowerCase()
  const bar = BARS[equipment]
  if (!exercise.weighted || exercise.unit === 'seconds' || !(weight >= (bar ? bar * 1.5 : LIGHT))) return []
  const gap = GAPS[equipment] ?? 2.5
  const sets: WarmUpSet[] = bar ? [{ weight: bar, reps: 10, bar: true }] : []
  // With little on the bar, half the weight is too close to the empty bar to be a step.
  for (const { part, reps } of bar && weight < bar * 3 ? PARTS.slice(1) : PARTS) {
    const rounded = Math.round((weight * part) / gap) * gap
    if (rounded > (sets.at(-1)?.weight ?? 0) && rounded <= weight * 0.9) sets.push({ weight: rounded, reps, bar: false })
  }
  return sets.length > 1 ? sets : []
}
