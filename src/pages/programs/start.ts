import { supersets } from '../../lib/logEdit'
import type { Exercise, Settings, Week, Workout, WorkoutItem } from '../../types'
import { parseWeight } from '../build/draft'
import type { Program, ProgramWorkout } from './plans'

type Catalog = ReadonlyMap<string, Exercise>

/** About how long a workout takes, to 5 minutes: 4 seconds for a rep, 90 seconds of rest, and a minute to get ready for an exercise. */
export function minutesFor(items: readonly WorkoutItem[], catalog: Catalog) {
  const seconds = supersets(items).reduce((sum, group) => {
    const work = group.reduce((s, i) => s + i.sets * i.reps * (catalog.get(i.exerciseId)?.unit === 'seconds' ? 1 : 4), 0)
    return sum + work + Math.max(...group.map((i) => i.sets)) * 90 + group.length * 60
  }, 0)
  return Math.max(5, Math.round(seconds / 300) * 5)
}
/** "about 40 minutes", or "40 to 50 minutes" when the workouts differ. */
export function programTime({ workouts }: Program, catalog: Catalog) {
  const all = workouts.map((w) => minutesFor(w.items, catalog))
  const [least, most] = [Math.min(...all), Math.max(...all)]
  return least === most ? `about ${least} minutes` : `${least} to ${most} minutes`
}

/** Exercises that need a weight to begin with. Ones that were lifted before go on from there. */
export const asksWeights = ({ workouts }: Program, catalog: Catalog, lifted: (id: string) => boolean): string[] =>
  [...new Set(workouts.flatMap((w) => w.items.map((i) => i.exerciseId)))].filter((id) => catalog.get(id)?.weighted && !lifted(id))

/** Two chosen days follow each other. Sunday comes before Monday. */
export const hasDaysInARow = (days: readonly number[]) => days.some((d) => days.includes((d + 1) % 7))

/** What is wrong with the number of days, or null when it is right. */
export function daysProblem(program: Program, days: readonly number[]) {
  const left = program.workouts.length - days.length
  if (!left) return null
  const n = Math.abs(left)
  return left > 0 ? `Choose ${n} more ${n === 1 ? 'day' : 'days'}.` : `Choose ${n} ${n === 1 ? 'day' : 'days'} less. This program has ${program.workouts.length}.`
}

const sameItems = (a: readonly WorkoutItem[], b: readonly WorkoutItem[]) =>
  a.length === b.length && a.every((x, i) => { const y = b[i]!; return x.exerciseId === y.exerciseId && x.sets === y.sets && x.reps === y.reps && !x.withNext === !y.withNext })

/** The workout to save. One they already have and did not change is used again. Another one with the same name gives "Push day 2". */
function toWorkout({ name, items }: ProgramWorkout, workouts: readonly Workout[], createdAt: number): Workout {
  const same = workouts.find((w) => sameItems(w.items, items) && (w.name === name || (w.name.startsWith(`${name} `) && /^\d+$/.test(w.name.slice(name.length + 1)))))
  if (same) return same
  let free = name
  for (let i = 2; workouts.some((w) => w.name === free); i++) free = `${name} ${i}`
  return { id: crypto.randomUUID(), name: free, items, createdAt }
}

/** Everything to save when a program starts: its workouts, a whole new week, and the start weights. Or what is wrong with a weight. */
export function startProgram({ program, days, workouts, settings, asked, weights, catalog, now }: {
  program: Program
  /** As many as the program has workouts. */
  days: readonly number[]
  workouts: readonly Workout[]
  settings: Pick<Settings, 'startWeights'>
  /** Exercises that got a field for the start weight. */
  asked: readonly string[]
  /** As typed, only the ones that were changed. */
  weights: Record<string, string>
  catalog: Catalog
  now: number
}): { workouts: Workout[]; week: Week; startWeights: Record<string, number> } | string {
  const startWeights = { ...settings.startWeights }
  for (const id of asked) {
    const text = weights[id]
    if (text === undefined) continue
    const weight = parseWeight(text)
    if (weight === null) return `Check the start weight of ${catalog.get(id)?.name}. Use a number in kg, for example 42.5.`
    if (weight === undefined) delete startWeights[id]
    else startWeights[id] = weight
  }
  const saved = program.workouts.map((w, i) => toWorkout(w, workouts, now + i))
  const week: Week = Array<string | null>(7).fill(null)
  ;[...days].sort((a, b) => a - b).forEach((day, i) => { week[day] = saved[i]?.id ?? null })
  return { workouts: saved, week, startWeights }
}
