import { kg } from '../../lib/format'

export const BARS = [20, 15, 10]
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

export interface Loading {
  /** What the bar weighs with these plates. The nearest possible weight when the asked one cannot be made. */
  total: number
  /** Plates on one side, heaviest first. */
  side: number[]
}

/** The plates for a weight. Null when it is lighter than the bar. A tie between two weights goes to the lighter one. */
export function platesFor(weight: number, bar: number): Loading | null {
  if (weight < bar) return null
  // Counted in smallest plates, which are whole numbers.
  const smallest = PLATES.at(-1)!
  const count = Math.ceil((weight - bar) / 2 / smallest - 0.5)
  const side: number[] = []
  let left = count * smallest
  for (const plate of PLATES) while (left >= plate) { side.push(plate); left -= plate }
  return { total: bar + 2 * count * smallest, side }
}

/** "20 + 10 + 1.25", and "3 × 25 + 5" when there are three or more of one plate. */
export const plateList = (side: number[]) =>
  PLATES.flatMap((plate) => {
    const count = side.filter((p) => p === plate).length
    return count > 2 ? [`${count} × ${kg(plate)}`] : Array<string>(count).fill(kg(plate))
  }).join(' + ')
