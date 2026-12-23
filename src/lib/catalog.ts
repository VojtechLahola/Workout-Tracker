import type { Exercise, ExerciseDetails } from '../types'

const load = async <T,>(file: string): Promise<T> => {
  const res = await fetch(`./exercises/${file}`)
  if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`)
  return res.json() as Promise<T>
}

let details: Promise<Record<string, ExerciseDetails>> | undefined

export const loadCatalog = () => load<Exercise[]>('catalog.json')
/** Instructions and tips. A larger file, so only the exercise page asks for it. */
export async function loadDetails(id: string): Promise<ExerciseDetails | undefined> {
  details ??= load<Record<string, ExerciseDetails>>('details.json').catch((e: unknown) => {
    details = undefined
    throw e
  })
  return (await details)[id]
}
export const pictureUrl = (id: string, pose: 'main' | 'start' = 'main') => `./exercises/img/${id}-${pose}.webp`
