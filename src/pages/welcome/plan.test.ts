import { describe, expect, it } from 'vitest'
import type { Workout } from '../../types'
import { choosePlan, hasNoRest, newAnswers, parseAnswers, planned, saveSteps, suggestDays, swap, template, type Answers } from './plan'

const EVERY = [0, 1, 2, 3, 4, 5, 6]
const none = Array<string | null>(7).fill(null)
const answers = (days: number[], equipment: Answers['equipment'] = 'gym'): Answers => ({ ...newAnswers(days), equipment, plan: choosePlan(equipment, days) })
const own: Workout = { id: 'own', name: 'My workout', items: [{ exerciseId: 'squat', sets: 5, reps: 5 }], createdAt: 1 }

describe('choosing the workouts', () => {
  it('uses the full body for one or two gym days', () => {
    expect(choosePlan('gym', [2])).toEqual([null, null, 'Full body', null, null, null, null])
    expect(choosePlan('gym', [3, 0])).toEqual(['Full body', null, null, 'Full body', null, null, null])
  })
  it('spreads push, pull and legs from three gym days on', () => {
    expect(choosePlan('gym', [4, 0, 2])).toEqual(['Push day', null, 'Pull day', null, 'Leg day', null, null])
  })
  it('never has the same gym workout two days in a row, whatever days are chosen', () => {
    for (let bits = 0; bits < 128; bits++) {
      const days = EVERY.filter((i) => bits & (1 << i))
      const plan = choosePlan('gym', days)
      expect(plan.flatMap((n, i) => (n ? [i] : []))).toEqual(days)
      if (days.length < 3) continue
      expect(hasNoRest(plan), String(days)).toBe(false)
      expect(planned(plan)).toHaveLength(3)
    }
  })
  it('repeats one workout at home', () => {
    expect(new Set(choosePlan('dumbbells', EVERY))).toEqual(new Set(['Dumbbells at home']))
    expect(planned(choosePlan('none', [1, 4]))).toEqual([{ template: template('No equipment'), days: [1, 4] }])
  })
  it('notices days without rest, also from Sunday to Monday', () => {
    expect(hasNoRest(choosePlan('none', [0, 2, 4]))).toBe(false)
    expect(hasNoRest(choosePlan('none', [0, 6]))).toBe(true)
    expect(hasNoRest(swap(choosePlan('gym', [0, 1, 2]), 'Pull day', 'Full body'))).toBe(true)
  })
  it('suggests days that are still free', () => {
    expect(suggestDays(none, [])).toEqual([0, 2, 4])
    expect(suggestDays(['own', null, null, null, 'deleted', null, null], [own])).toEqual([2, 4])
    expect(suggestDays(['own', null, 'own', null, 'own', null, null], [own])).toEqual([1, 3, 5])
    expect(suggestDays(EVERY.map(() => 'own'), [own])).toEqual([])
  })
})

describe('saving', () => {
  it('keeps the days, workouts and start weights that are not replaced', () => {
    const settings = { week: ['own', 'own', null, null, null, null, null], startWeights: { deadlift: 100, squat: 60, ohp: 30 } }
    const a = answers([0, 2, 4])
    const steps = saveSteps(a, [own], settings, { squat: 80, ohp: undefined, 'bench-press': 50 })
    expect(steps).toHaveLength(3)
    expect(steps[2]!.week).toEqual([a.ids['Push day'], 'own', a.ids['Pull day'], null, a.ids['Leg day'], null, null])
    for (const s of steps) expect(s.startWeights).toEqual({ deadlift: 100, squat: 80, 'bench-press': 50 })
  })
  it('can be repeated after stopping halfway, with the same result', () => {
    const settings = { week: ['own', null, null, null, 'own', null, null], startWeights: {} }
    const a = answers([0, 2, 4])
    const steps = saveSteps(a, [own], settings, {})
    const first = steps[0]!
    // Pull and legs are not saved yet, so their days still are as they were.
    expect(first.week).toEqual([a.ids['Push day'], null, null, null, 'own', null, null])
    const again = saveSteps(a, [own, first.workout], first, {})
    expect(again.map((s) => s.workout)).toEqual(steps.map((s) => s.workout))
    expect(again.at(-1)).toEqual(steps.at(-1))
  })
  it('uses a ready-made workout they already have', () => {
    const push: Workout = { id: 'push', name: 'Push day', items: template('Push day').items, createdAt: 5 }
    const steps = saveSteps(answers([0, 2, 4]), [push], { week: [null, 'push', null, null, null, null, null], startWeights: {} }, {})
    expect(steps[0]!.workout).toBe(push)
    expect(steps[2]!.week.slice(0, 2)).toEqual(['push', 'push'])
  })
  it('gives another name when they changed theirs, also when saving again', () => {
    const push: Workout = { ...own, id: 'push', name: 'Push day' }
    const a = answers([0, 2, 4])
    const { workout } = saveSteps(a, [push], { week: none, startWeights: {} }, {})[0]!
    expect(workout).toMatchObject({ id: a.ids['Push day'], name: 'Push day 2' })
    expect(saveSteps(a, [push, workout], { week: none, startWeights: {} }, {})[0]!.workout).toEqual(workout)
  })
})

it('reads stored answers and ignores broken ones', () => {
  const a = answers([1, 3])
  expect(parseAnswers(JSON.stringify(a))).toEqual(a)
  for (const text of [null, '', '{', '{}', '[]', JSON.stringify({ ...a, plan: ['Gone'] }), JSON.stringify({ ...a, ids: {} })]) expect(parseAnswers(text)).toBeNull()
})
