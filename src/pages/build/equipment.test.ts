import { expect, it } from 'vitest'
import { equipmentGroup } from './equipment'

it.each([
  ['barbell', 'Barbell'], ['ez bar', 'Barbell'], ['dumbbell', 'Dumbbell'], ['kettlebell', 'Kettlebell'], ['cable', 'Machine or cable'],
  ['smith machine', 'Machine or cable'], ['chest press machine', 'Machine or cable'], ['pull up bar', 'Body weight'], ['bodyweight', 'Body weight'],
  ['loop band', 'Other'], ['something new', 'Other'],
])('puts %s in the group %s', (equipment, group) => expect(equipmentGroup(equipment)).toBe(group))
