import type { Workout, WorkoutItem } from '../../types'
import type { Start } from '../workouts/templates'

/** A workout that is not saved yet. */
export interface Draft {
  name: string
  items: WorkoutItem[]
  /** 0 is Monday. */
  days: number[]
  /** Start weights as typed, only for the ones that were changed. */
  weights: Record<string, string>
  /** Key of the page visit that filled it in, so a reload does not fill it in again. */
  visit?: string
}

export const newDraft = (workout: Workout | undefined, week: readonly (string | null)[]): Draft => ({
  name: workout?.name ?? '',
  items: workout?.items ?? [],
  days: workout ? week.flatMap((id, i) => (id === workout.id ? [i] : [])) : [],
  weights: {},
})
/** Fills in a ready-made workout or a copy. A name and days that were already chosen stay. */
export const fillDraft = (draft: Draft, start: Pick<Start, 'name' | 'items'>, visit?: string): Draft => ({
  ...draft, name: draft.name.trim() ? draft.name : start.name, items: start.items, ...(visit === undefined ? {} : { visit }),
})

export function readDraft(key: string): Draft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null
    return draft && Array.isArray(draft.items) ? draft : null
  } catch {
    return null
  }
}
export function storeDraft(key: string, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
  } catch { /* storage is blocked: the draft lives as long as the page */ }
}

/** Kilograms from "62,5" or "62.5". Empty or 0 gives undefined, anything else that is not a weight gives null. */
export function parseWeight(text: string): number | undefined | null {
  const clean = text.trim().replace(',', '.')
  if (!clean) return undefined
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(clean) || Number(clean) > 1000) return null
  return Number(clean) || undefined
}
