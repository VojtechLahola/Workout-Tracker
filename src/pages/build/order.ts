import { joinSupersets, supersets } from '../../lib/logEdit'
import type { WorkoutItem } from '../../types'

/** Moves an exercise one place. It jumps over a superset of others as a whole, and leaves its own superset when it moves past the end of it. */
export function moveItem(items: readonly WorkoutItem[], index: number, by: -1 | 1): WorkoutItem[] {
  const groups = supersets(items)
  let start = 0
  const at = groups.findIndex((group) => { start += group.length; return index < start })
  const group = groups[at]
  if (!group) return [...items]
  const place = index - (start - group.length)
  if (group[place + by]) {
    group.splice(place + by, 0, ...group.splice(place, 1))
  } else if (groups[at + by]) {
    const [item] = group.splice(place, 1)
    groups.splice(by === 1 ? at + 2 : at - 1, 0, [item!])
  }
  return joinSupersets(groups)
}

/** Turns the superset with the following exercise on or off. The last exercise has none. */
export const toggleSuperset = (items: readonly WorkoutItem[], index: number): WorkoutItem[] =>
  items.map(({ withNext, ...item }, i) => ((i === index ? !withNext && i < items.length - 1 : withNext) ? { ...item, withNext: true as const } : item))

export const countSupersets = (items: readonly WorkoutItem[]) => supersets(items).filter((group) => group.length > 1).length
