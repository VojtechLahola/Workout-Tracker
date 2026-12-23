import type { Exercise } from '../types'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })

/** "62.5" */
export const kg = (weight: number) => number.format(weight)
/** "62.5 kg" or "Body weight" */
export const weightLabel = (weight: number) => (weight === 0 ? 'Body weight' : `${kg(weight)} kg`)
/** "3 sets of 8 reps" */
export const setsLabel = (sets: number, reps: number, unit: Exercise['unit'] = 'reps') =>
  `${sets} ${sets === 1 ? 'set' : 'sets'} of ${reps} ${reps === 1 ? unit.slice(0, -1) : unit}`
/** plural(2, 'workout') gives "2 workouts" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase()
