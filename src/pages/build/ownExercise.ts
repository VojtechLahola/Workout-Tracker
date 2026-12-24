import type { Exercise, Muscle, OwnExercise } from '../../types'
import { EQUIPMENT, equipmentGroup, type Equipment } from './equipment'

export const MUSCLES: Muscle[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body']
export const MAX_NAME = 60
export const isOwn = (exerciseId: string) => exerciseId.startsWith('own-')

/** How each group is saved. These are words the catalog uses too, so filters and the plate calculator know them. */
const SAVED_AS: Record<Equipment, string> = {
  Barbell: 'barbell', Dumbbell: 'dumbbell', Kettlebell: 'kettlebell', 'Machine or cable': 'machine', 'Body weight': 'bodyweight', Other: 'other',
}

/** The dialog as it is filled in. */
export interface Form {
  name: string
  muscle: Muscle | ''
  equipment: Equipment | ''
  weighted: boolean
  unit: 'reps' | 'seconds'
  /** As typed. Empty is the usual step. */
  step: string
}
export const newForm = (name = ''): Form => {
  const text = name.trim().slice(0, MAX_NAME)
  return { name: text.charAt(0).toUpperCase() + text.slice(1), muscle: '', equipment: '', weighted: true, unit: 'reps', step: '' }
}
export const formOf = (e: Exercise | OwnExercise): Form => ({ name: e.name, muscle: e.muscle, equipment: equipmentGroup(e.equipment), weighted: e.weighted, unit: e.unit, step: String(e.step) })

/** The usual step in kg, the same as in the catalog: the next pair of dumbbells, or the smallest plates on both sides. */
export const usualStep = ({ equipment, muscle }: Pick<Form, 'equipment' | 'muscle'>) =>
  equipment === 'Kettlebell' ? 4 : equipment === 'Dumbbell' ? 2 : equipment === 'Barbell' && muscle === 'Legs' ? 5 : 2.5

/** The exercise to save, or what is still wrong. */
export function readForm(form: Form, base: Pick<OwnExercise, 'id' | 'createdAt'>): OwnExercise | string {
  const name = form.name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME)
  if (!name) return 'Give the exercise a name.'
  if (!form.muscle) return 'Choose the main muscle.'
  if (!form.equipment || !EQUIPMENT.includes(form.equipment)) return 'Choose what you do it with.'
  const text = form.step.trim().replace(',', '.')
  const step = form.weighted && text ? Number(text) : usualStep(form)
  if (!/^\d*\.?\d{0,2}$/.test(form.weighted ? text : '') || !(step >= 0.25 && step <= 100)) return 'Check the weight step. Use a number from 0.25 to 100 kg.'
  return { id: base.id, createdAt: base.createdAt, hidden: false, name, muscle: form.muscle, equipment: SAVED_AS[form.equipment], weighted: form.weighted, unit: form.unit, step }
}

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/** Another exercise with the same name, also when it is written "pull up" instead of "Pull-up". */
export const sameName = <T extends { id: string; name: string }>(name: string, exercises: Iterable<T>, id: string): T | undefined =>
  plain(name) ? [...exercises].find((e) => e.id !== id && plain(e.name) === plain(name)) : undefined
