import type { DateKey, Exercise, LoggedExercise, Settings, Workout, WorkoutItem, WorkoutLog } from '../types'
import { addDays, weekdayIndex } from './dates'

/** Completed workouts in a row at one weight before the weight goes up. */
export const WINS_TO_INCREASE = 3
/** How far ahead the plan is calculated. */
export const PLAN_DAYS = 56

export interface PlannedExercise extends WorkoutItem {
  /** Weight to lift in kg (0: body weight). For a finished exercise, the weight lifted. */
  weight: number
  /** Increase since last time in kg, 0 when it stays the same. */
  increase: number
  /** Successful workouts in a row at this weight, before this one: 0, 1 or 2. */
  wins: number
  /** Every set is ticked off. */
  done: boolean
}

export interface PlannedDay {
  date: DateKey
  workoutId: string
  name: string
  exercises: PlannedExercise[]
  /** Every exercise is done. */
  done: boolean
  /** Lies before today, so the weights come from the log. */
  past: boolean
}

export interface WeightPoint {
  date: DateKey
  weight: number
}

interface State {
  weight: number
  wins: number
}

type Catalog = ReadonlyMap<string, Exercise>

export const isDone = (e: LoggedExercise | undefined): e is LoggedExercise => !!e && e.sets.length > 0 && e.sets.every((s) => s.done)
export const hitTarget = (e: LoggedExercise) => isDone(e) && e.sets.every((s) => s.reps >= e.target)
const byDate = (logs: readonly WorkoutLog[]) => [...logs].sort((a, b) => (a.date < b.date ? -1 : 1))

const stepOf = (catalog: Catalog, id: string, weight: number) => {
  const ex = catalog.get(id)
  // Body weight exercises stay at body weight until the user adds weight.
  if (!ex || (!ex.weighted && weight === 0)) return 0
  return ex.step
}

/** Weight for the next workout, with the state after any increase. */
function next(state: State, step: number): State & { increase: number } {
  if (state.wins < WINS_TO_INCREASE || step === 0) return { weight: state.weight, wins: Math.min(state.wins, WINS_TO_INCREASE - 1), increase: 0 }
  return { weight: state.weight + step, wins: 0, increase: step }
}

/** State after a finished exercise. Lifting another weight than planned starts the count again there. */
function record(state: State, step: number, entry: LoggedExercise): State {
  const plan = next(state, step)
  const wins = entry.weight === plan.weight ? plan.wins : 0
  return { weight: entry.weight, wins: hitTarget(entry) ? wins + 1 : 0 }
}

export interface PlanInput {
  workouts: readonly Workout[]
  settings: Pick<Settings, 'week' | 'startWeights'>
  logs: readonly WorkoutLog[]
  catalog: Catalog
  today: DateKey
}

export interface Plan {
  /** Past logged days, and every planned day from today on. Rest days are absent. */
  days: ReadonlyMap<DateKey, PlannedDay>
  /** Finished lifts of an exercise, oldest first. */
  history(exerciseId: string): WeightPoint[]
  /** Coming lifts of an exercise from today on, not yet finished ones only. */
  upcoming(exerciseId: string): (WeightPoint & { increase: number })[]
  /** First day from `from` on (default today) that is not finished, optionally for one workout. */
  nextDay(workoutId?: string, from?: DateKey): PlannedDay | undefined
}

/**
 * Replays everything that was lifted, then walks through the coming days.
 * Each planned day assumes the workouts before it go well, so the plan corrects itself whenever a log changes.
 */
export function buildPlan({ workouts, settings, logs, catalog, today }: PlanInput): Plan {
  const days = new Map<DateKey, PlannedDay>()
  const history = new Map<string, WeightPoint[]>()
  const states = new Map<string, State>()
  const stateOf = (id: string): State => states.get(id) ?? { weight: settings.startWeights[id] ?? 0, wins: 0 }

  const finish = (date: DateKey, id: string, entry: LoggedExercise) => {
    const before = stateOf(id)
    states.set(id, record(before, stepOf(catalog, id, before.weight), entry))
    const list = history.get(id) ?? []
    list.push({ date, weight: entry.weight })
    history.set(id, list)
  }

  let todayLog: WorkoutLog | undefined
  for (const log of byDate(logs)) {
    if (log.date === today) todayLog = log
    if (log.date >= today) continue
    const exercises = log.items.map((item): PlannedExercise => {
      const entry = log.entries[item.exerciseId]
      const plan = next(stateOf(item.exerciseId), stepOf(catalog, item.exerciseId, stateOf(item.exerciseId).weight))
      if (isDone(entry)) finish(log.date, item.exerciseId, entry)
      return { ...item, weight: entry?.weight ?? plan.weight, increase: 0, wins: plan.wins, done: isDone(entry) }
    })
    days.set(log.date, { date: log.date, workoutId: log.workoutId, name: log.name, exercises, done: exercises.every((e) => e.done), past: true })
  }

  const byId = new Map(workouts.map((w) => [w.id, w]))
  for (let i = 0; i < PLAN_DAYS; i++) {
    const date = addDays(today, i)
    const log = i === 0 ? todayLog : undefined
    const planned = byId.get(settings.week[weekdayIndex(date)] ?? '')
    const source = log ? { id: log.workoutId, name: log.name, items: log.items } : planned
    if (!source || !source.items.length) continue
    const exercises = source.items.map((item): PlannedExercise => {
      const id = item.exerciseId
      const state = stateOf(id)
      const plan = next(state, stepOf(catalog, id, state.weight))
      const entry = log?.entries[id]
      if (isDone(entry)) {
        finish(date, id, entry)
        return { ...item, weight: entry.weight, increase: 0, wins: plan.wins, done: true }
      }
      states.set(id, { weight: plan.weight, wins: plan.wins + 1 })
      return { ...item, weight: plan.weight, increase: plan.increase, wins: plan.wins, done: false }
    })
    days.set(date, { date, workoutId: source.id, name: source.name, exercises, done: exercises.every((e) => e.done), past: false })
  }

  const ordered = [...days.values()]
  return {
    days,
    history: (id) => history.get(id) ?? [],
    upcoming: (id) =>
      ordered.filter((d) => !d.past).flatMap((d) => d.exercises.filter((e) => e.exerciseId === id && !e.done).map((e) => ({ date: d.date, weight: e.weight, increase: e.increase }))),
    nextDay: (workoutId, from = today) => ordered.find((d) => !d.past && d.date >= from && !d.done && (!workoutId || d.workoutId === workoutId)),
  }
}

/** A fresh log for a day, with nothing ticked off yet. */
export const emptyLog = (date: DateKey, workout: Pick<Workout, 'id' | 'name' | 'items'>): WorkoutLog => ({
  date, workoutId: workout.id, name: workout.name, items: workout.items, entries: {},
})
/** A fresh entry for one exercise, with every set at its target. */
export const emptyEntry = (planned: PlannedExercise): LoggedExercise => ({
  weight: planned.weight,
  target: planned.reps,
  sets: Array.from({ length: planned.sets }, () => ({ reps: planned.reps, done: false })),
})
/** Days with at least one finished exercise. */
export const countWorkouts = (logs: readonly WorkoutLog[]) => logs.filter((l) => Object.values(l.entries).some(isDone)).length
/** Heaviest finished weight for each exercise. */
export function bestLifts(logs: readonly WorkoutLog[]): Map<string, number> {
  const best = new Map<string, number>()
  for (const l of logs) for (const [id, e] of Object.entries(l.entries)) if (isDone(e)) best.set(id, Math.max(best.get(id) ?? 0, e.weight))
  return best
}
/** Finished lifts of one exercise, oldest first. */
export const liftHistory = (logs: readonly WorkoutLog[], id: string): WeightPoint[] =>
  byDate(logs).flatMap((l) => (isDone(l.entries[id]) ? [{ date: l.date, weight: l.entries[id]!.weight }] : []))
