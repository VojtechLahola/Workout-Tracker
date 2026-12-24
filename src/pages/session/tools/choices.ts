/** Seconds of rest to choose from. 0 is off. */
const RESTS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 0]
/** Kilograms the weight can go up by. */
const STEPS = [0.5, 1, 1.25, 2, 2.5, 4, 5, 10]

/** The choices, with the saved one among them when it is not a usual one. */
const including = (list: number[], saved: number | undefined) => (saved === undefined || list.includes(saved) ? list : [saved, ...list])
export const restChoices = (saved: number | undefined) => including(RESTS, saved)
export const stepChoices = (saved: number | undefined) => including(STEPS, saved)

/** "45 s", "2 min", "1 min 30 s" or "no rest" */
export function restLabel(seconds: number) {
  if (!seconds) return 'no rest'
  const minutes = Math.floor(seconds / 60)
  return [minutes && `${minutes} min`, seconds % 60 && `${seconds % 60} s`].filter(Boolean).join(' ')
}

/** A map of settings with one value changed. Undefined takes it out. */
export function withChoice<T>(map: Record<string, T>, id: string, value: T | undefined): Record<string, T> {
  const { [id]: _old, ...rest } = map
  return value === undefined ? rest : { ...rest, [id]: value }
}
