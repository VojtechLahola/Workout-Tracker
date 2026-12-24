import type { Exercise } from '../../types'

/** Short forms people type, and words the catalog spells differently. */
const ALIASES: Record<string, string> = {
  db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', rdl: 'romanian deadlift', calves: 'calf', flyes: 'fly', flys: 'fly', flies: 'fly', abs: 'core', trx: 'suspension',
}

/** Double letters count once, so "dumbell" finds "dumbbell". */
const single = (text: string) => text.replace(/([a-z])\1+/g, '$1')
const words = (text: string) => single(text.toLowerCase()).split(/[^a-z0-9]+/).filter(Boolean)

const queryWords = (query: string) =>
  query.toLowerCase().split(/[^a-z0-9]+/).flatMap((w) => words(ALIASES[w] ?? (w.length > 2 ? w.replace(/([^s])s$/, '$1') : w)))

const indexOf = (text: string) => {
  const list = words(text)
  return { list, joined: single(list.join('')) }
}
type Index = ReturnType<typeof indexOf>
const cache = new WeakMap<Exercise, { name: Index; all: Index }>()
const indexesOf = (e: Exercise) => {
  let found = cache.get(e)
  if (!found) {
    // The id has other common words for the exercise, but the id of an own exercise is random.
    const name = e.own ? e.name : `${e.name} ${e.id}`
    found = { name: indexOf(name), all: indexOf(`${name} ${e.equipment} ${e.muscle} ${e.equipment === 'bodyweight' ? 'body weight' : ''}`) }
    cache.set(e, found)
  }
  return found
}

/** Exercises where every word of the query starts a word of the name, equipment or muscle, in any order. Matching names come first. */
export function searchExercises(exercises: Exercise[], query: string) {
  const asked = queryWords(query)
  const fits = ({ list, joined }: Index) => asked.every((q, i) =>
    // A single letter before other words is a word of its own, as in "t bar".
    list.some((w) => (q.length === 1 && i < asked.length - 1 ? w === q : w.startsWith(q)))
    // The joined text finds "pullup" in "pull up".
    || (q.length > 3 && joined.includes(q)))
  const byName = exercises.filter((e) => fits(indexesOf(e).name))
  const names = new Set(byName)
  return [...byName, ...exercises.filter((e) => !names.has(e) && fits(indexesOf(e).all))]
}
