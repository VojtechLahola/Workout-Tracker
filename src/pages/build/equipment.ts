export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Kettlebell', 'Machine or cable', 'Body weight', 'Other'] as const
export type Equipment = (typeof EQUIPMENT)[number]

const GROUPS: Record<string, Equipment> = {
  barbell: 'Barbell', 'ez bar': 'Barbell', 'trap bar': 'Barbell',
  dumbbell: 'Dumbbell', kettlebell: 'Kettlebell',
  cable: 'Machine or cable', 'leg press': 'Machine or cable', 'leg curl': 'Machine or cable', 'leg extension': 'Machine or cable',
  'pec deck': 'Machine or cable', 'hack squat': 'Machine or cable', 'glute ham developer': 'Machine or cable',
  // You lift yourself, also when that needs something to hang from or stand on.
  bodyweight: 'Body weight', 'pull up bar': 'Body weight', 'dip station': 'Body weight', 'flat bench': 'Body weight', 'plyo box': 'Body weight', rings: 'Body weight', 'climbing rope': 'Body weight',
}

/** The catalog knows about 50 kinds of equipment. This makes a few groups of them that fit in a filter. */
export const equipmentGroup = (equipment: string): Equipment =>
  GROUPS[equipment] ?? (equipment.includes('machine') ? 'Machine or cable' : 'Other')
