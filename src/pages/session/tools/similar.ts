import type { Exercise, Muscle } from '../../../types'
import { equipmentGroup } from '../../build/equipment'

/** Kinds of movement for each muscle, told from the name. The first one that fits counts. */
const MOVEMENTS: Record<Muscle, RegExp[]> = {
  Chest: [/fly|pec deck|svend|pullover/, /press|push|dip/],
  Back: [/shrug/, /pullover|straight-arm/, /pull ?down|pull-?up|pull up|chin-?up|muscle|rope climb/, /row|bench pull|face pull/, /deadlift|extension|good morning|rack pull|superman/],
  Shoulders: [/shrug/, /face pull|reverse fly|rear delt|pull apart|y-fly/, /front raise/, /lateral raise|upright row/, /clean|jerk/, /press|push up/],
  Arms: [/wrist|pinch/, /tricep|skull|dip|press/, /curl/],
  Legs: [/calf/, /leg curl|hamstring curl|nordic hamstring/, /(leg|knee) extension|sissy|reverse nordic/, /adduction|abduction|clamshell|hydrant|lateral walk/, /thrust|bridge|kickback|glute drive|pull-through/, /deadlift|rdl|good morning|swing/, /lunge|split squat|step/, /squat|leg press|wall sit/],
  Core: [/(leg|knee) raise|toes to bar|hanging/, /twist|side bend|pallof|side plank/, /plank|hold|rollout|sit$/, /crunch|sit-up|v ups/],
  'Full body': [/carry|walk|sled/, /clean|snatch|jerk/, /swing/],
}
const movementOf = (e: Exercise) => MOVEMENTS[e.muscle].findIndex((m) => m.test(e.name.toLowerCase()))

/**
 * Exercises that can take the place of another one: the same muscle, and if possible the same movement.
 * Other equipment comes first, because the usual one is often taken. `exercises` has the popular ones first, and that order stays.
 */
export function similarExercises(exercise: Exercise, exercises: readonly Exercise[], without: ReadonlySet<string>, count = 6): Exercise[] {
  const own = equipmentGroup(exercise.equipment)
  const movement = movementOf(exercise)
  // When the name says nothing about the movement, any exercise for the muscle will do.
  const sameMovement = (e: Exercise) => movement < 0 || movementOf(e) === movement
  const rank = (e: Exercise) => {
    const group = equipmentGroup(e.equipment)
    return (sameMovement(e) ? 0 : 8) + (e.unit === exercise.unit ? 0 : 4) + (group === 'Other' ? 2 : 0) + (group === own ? 1 : 0)
  }
  // More than two with the same kind of equipment only when the movement has nothing else.
  const used = new Map<string, number>()
  const order = (e: Exercise) => {
    const group = equipmentGroup(e.equipment)
    used.set(group, (used.get(group) ?? 0) + 1)
    return (sameMovement(e) ? 0 : 2) + (used.get(group)! > 2 ? 1 : 0)
  }
  return exercises
    .filter((e) => e.muscle === exercise.muscle && e.id !== exercise.id && !without.has(e.id))
    .map((e) => ({ e, rank: rank(e) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ e }) => ({ e, order: order(e) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ e }) => e)
}
