import type { Settings, Week, Workout, WorkoutItem } from '../../types'
import { TEMPLATES, type Template } from '../workouts/templates'

export type Equipment = 'gym' | 'dumbbells' | 'none'
/** Name of the ready-made workout for each day, Monday first. Null: not a day of this plan. */
export type DayPlan = (string | null)[]

/** Everything filled in so far. Kept in sessionStorage, so a reload does not lose it. */
export interface Answers {
  equipment: Equipment | null
  /** 0 is Monday. */
  days: number[]
  plan: DayPlan
  /** Start weights as typed. */
  weights: Record<string, string>
  /** An id for each ready-made workout, made once, so saving again never makes a second one. */
  ids: Record<string, string>
  createdAt: number
  saved: boolean
}

const FULL_BODY = 'Full body'
const SPLIT = ['Push day', 'Pull day', 'Leg day']
const AT_HOME = { dumbbells: 'Dumbbells at home', none: 'No equipment' }
export const template = (name: string): Template => TEMPLATES.find((t) => t.name === name)!

/** Which workout to do on which of the chosen days. */
export function choosePlan(equipment: Equipment | null, days: readonly number[]): DayPlan {
  const plan: DayPlan = Array<string | null>(7).fill(null)
  if (!equipment) return plan
  const sorted = [...days].sort((a, b) => a - b)
  sorted.forEach((day, i) => {
    if (equipment !== 'gym') plan[day] = AT_HOME[equipment]
    else plan[day] = sorted.length < 3 ? FULL_BODY : SPLIT[i % 3]!
  })
  // The week repeats: Sunday comes right before Monday. With 4 or 7 days both would be push days.
  if (plan[6] && plan[6] === plan[0] && SPLIT.includes(plan[6])) plan[6] = SPLIT[1]!
  return plan
}

/** True when two days in a row train the same muscles. Only push, pull and leg days can follow each other well. */
export const hasNoRest = (plan: DayPlan) =>
  plan.some((name, i) => {
    const next = plan[(i + 1) % 7]
    return !!name && !!next && (name === next || !SPLIT.includes(name) || !SPLIT.includes(next))
  })

/** Three days with rest in between. Days that already have a workout are left alone. */
export function suggestDays(week: Week, workouts: readonly Workout[]): number[] {
  const free = [0, 1, 2, 3, 4, 5, 6].filter((i) => !workouts.some((w) => w.id === week[i]))
  const best = free.filter((i) => [0, 2, 4].includes(i))
  return best.length ? best : free.slice(0, 3)
}

/** The workouts of a plan, each once, with their days. */
export const planned = (plan: DayPlan) =>
  [...new Set(plan)].filter((name) => name !== null).map((name) => ({ template: template(name), days: plan.flatMap((n, i) => (n === name ? [i] : [])) }))

export const swap = (plan: DayPlan, from: string, to: string): DayPlan => plan.map((name) => (name === from ? to : name))

const sameItems = (a: readonly WorkoutItem[], b: readonly WorkoutItem[]) =>
  a.length === b.length && a.every((x, i) => x.exerciseId === b[i]!.exerciseId && x.sets === b[i]!.sets && x.reps === b[i]!.reps)

/** The person's own copy of a ready-made workout, if they have it and did not change it. */
export const existing = (t: Template, workouts: readonly Workout[]) => workouts.find((w) => w.name === t.name && sameItems(w.items, t.items))

/** "Push day", or "Push day 2" when they already have another workout with that name. */
function freeName(name: string, workouts: readonly Workout[]) {
  const taken = (n: string) => workouts.some((w) => w.name === n)
  let free = name
  for (let i = 2; taken(free); i++) free = `${name} ${i}`
  return free
}

/** The workout that is saved for a ready-made one. */
export function toWorkout(t: Template, { ids, createdAt }: Pick<Answers, 'ids' | 'createdAt'>, workouts: readonly Workout[]): Workout {
  const id = ids[t.name]!
  const others = workouts.filter((w) => w.id !== id)
  return existing(t, workouts) ?? { id, name: freeName(t.name, others), items: t.items, createdAt: createdAt + TEMPLATES.indexOf(t) }
}

/**
 * What to save, one step for each workout. Every step has the whole week and all start weights, with the days of the
 * workouts saved so far, so the week never points to a workout that is not there yet when saving stops halfway.
 * `weights` are the start weights to change, undefined takes one away.
 */
export function saveSteps(answers: Answers, workouts: readonly Workout[], settings: Pick<Settings, 'week' | 'startWeights'>, weights: Record<string, number | undefined>) {
  const startWeights = { ...settings.startWeights }
  for (const [id, weight] of Object.entries(weights)) {
    if (weight === undefined) delete startWeights[id]
    else startWeights[id] = weight
  }
  let week = settings.week
  return planned(answers.plan).map(({ template: t, days }) => {
    const workout = toWorkout(t, answers, workouts)
    week = week.map((old, i) => (days.includes(i) ? workout.id : old))
    return { workout, week, startWeights }
  })
}

export const newAnswers = (days: number[]): Answers => ({
  equipment: null, days, plan: choosePlan(null, days), weights: {}, createdAt: Date.now(), saved: false,
  ids: Object.fromEntries(TEMPLATES.map((t) => [t.name, crypto.randomUUID()])),
})

export function parseAnswers(text: string | null): Answers | null {
  try {
    const a = JSON.parse(text ?? 'null') as Answers | null
    const ok = a && Array.isArray(a.days) && a.weights && Number.isInteger(a.createdAt) && TEMPLATES.every((t) => typeof a.ids?.[t.name] === 'string')
      && Array.isArray(a.plan) && a.plan.length === 7 && a.plan.every((n) => n === null || TEMPLATES.some((t) => t.name === n))
    return ok ? a : null
  } catch {
    return null
  }
}
export function readAnswers(key: string): Answers | null {
  try { return parseAnswers(sessionStorage.getItem(key)) } catch { return null }
}
export function storeAnswers(key: string, answers: Answers | null) {
  try {
    if (answers) sessionStorage.setItem(key, JSON.stringify(answers))
    else sessionStorage.removeItem(key)
  } catch { /* storage is blocked: the answers live as long as the page */ }
}
