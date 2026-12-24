import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Exercise, Workout } from '../../types'
import { PROGRAMS } from './plans'
import { asksWeights, daysProblem, hasDaysInARow, minutesFor, programTime, startProgram } from './start'

// The catalog is downloaded before a build and is not in git.
const FILE = 'public/exercises/catalog.json'
const catalog = new Map(existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Exercise[]).map((e) => [e.id, e]) : [])
const withCatalog = it.skipIf(!catalog.size)
const program = (id: string) => PROGRAMS.find((p) => p.id === id)!

describe('programs', () => {
  it('have different ids and names', () => {
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length)
    expect(new Set(PROGRAMS.map((p) => p.name)).size).toBe(PROGRAMS.length)
  })
  it.each(PROGRAMS)('$name has the right shape', ({ id, about, forWho, workouts, days, restBetween, picture }) => {
    expect(workouts.some((w) => w.items.some((i) => i.exerciseId === picture))).toBe(true)
    expect(id).toMatch(/^[a-z0-9-]+$/)
    expect(about && forWho).toBeTruthy()
    expect(days).toHaveLength(workouts.length)
    expect([...new Set(days)].sort()).toEqual(days)
    expect(days.every((d) => d >= 0 && d <= 6)).toBe(true)
    if (restBetween) expect(hasDaysInARow(days)).toBe(false)
    expect(new Set(workouts.map((w) => w.name)).size).toBe(workouts.length)
    const reps = new Map<string, number>()
    for (const { name, items } of workouts) {
      expect(name.length).toBeLessThanOrEqual(27)
      expect(items.length).toBeGreaterThan(3)
      expect(new Set(items.map((i) => i.exerciseId)).size).toBe(items.length)
      expect(items.at(-1)!.withNext).toBeUndefined()
      for (const i of items) {
        expect(i.sets >= 1 && i.sets <= 10 && i.reps >= 1).toBe(true)
        // One weight per exercise, so it needs the same reps every time.
        expect(reps.get(i.exerciseId) ?? i.reps, i.exerciseId).toBe(i.reps)
        reps.set(i.exerciseId, i.reps)
      }
    }
  })
  withCatalog.each(PROGRAMS)('$name uses exercises that exist', ({ workouts }) => {
    expect(workouts.flatMap((w) => w.items.map((i) => i.exerciseId)).filter((id) => !catalog.has(id))).toEqual([])
  })
  withCatalog('need only what the name says', () => {
    const equipment = (id: string) => new Set(program(id).workouts.flatMap((w) => w.items.map((i) => catalog.get(i.exerciseId)!.equipment)))
    expect(equipment('dumbbells-3')).toEqual(new Set(['dumbbell']))
    expect(equipment('body-weight-3')).toEqual(new Set(['bodyweight']))
  })
  withCatalog('take between 20 and 70 minutes', () => {
    for (const { workouts } of PROGRAMS) for (const w of workouts) {
      expect(minutesFor(w.items, catalog)).toBeGreaterThanOrEqual(20)
      expect(minutesFor(w.items, catalog)).toBeLessThanOrEqual(70)
    }
  })
})

describe('time', () => {
  const item = (exerciseId: string, withNext?: true) => ({ exerciseId, sets: 3, reps: 10, ...(withNext && { withNext }) })
  it('is shorter with a superset', () => {
    expect(minutesFor([item('a'), item('b')], catalog)).toBe(15)
    expect(minutesFor([item('a', true), item('b')], catalog)).toBe(10)
  })
  it('gives a range when workouts differ', () => {
    const p = { ...program('full-body-2'), workouts: [{ name: 'A', items: [item('a')] }, { name: 'B', items: [item('a'), item('b')] }] }
    expect(programTime(p, catalog)).toBe('10 to 15 minutes')
    expect(programTime({ ...p, workouts: [p.workouts[0]!] }, catalog)).toBe('about 10 minutes')
  })
})

describe('starting', () => {
  const full = program('full-body-2')
  const start = (more: Partial<Parameters<typeof startProgram>[0]> = {}) =>
    startProgram({ program: full, days: [4, 1], workouts: [], settings: { startWeights: { squat: 60, ohp: 30 } }, asked: ['squat', 'bench-press'], weights: {}, catalog, now: 100, ...more })
  const ok = (result: ReturnType<typeof startProgram>) => { if (typeof result === 'string') throw new Error(result); return result }

  it('puts the workouts on the days in the order of the week', () => {
    const { workouts, week } = ok(start())
    expect(workouts.map((w) => [w.name, w.createdAt])).toEqual([['Full body A', 100], ['Full body B', 101]])
    expect(week).toEqual([null, workouts[0]!.id, null, null, workouts[1]!.id, null, null])
  })
  it('keeps, changes and clears start weights', () => {
    expect(ok(start()).startWeights).toEqual({ squat: 60, ohp: 30 })
    expect(ok(start({ weights: { squat: '', 'bench-press': '42,5' } })).startWeights).toEqual({ ohp: 30, 'bench-press': 42.5 })
    expect(start({ weights: { squat: 'heavy' } })).toMatch(/^Check the start weight/)
  })
  it('does not add the same workouts twice', () => {
    const mine: Workout = { id: 'mine', name: 'Full body A', items: [], createdAt: 1 }
    const first = ok(start({ workouts: [mine] })).workouts
    expect(first.map((w) => w.name)).toEqual(['Full body A 2', 'Full body B'])
    expect(ok(start({ workouts: [mine, ...first] })).workouts).toEqual(first)
  })
  it('says how many days are missing or too many', () => {
    expect(daysProblem(full, [1])).toBe('Choose 1 more day.')
    expect(daysProblem(full, [1, 2])).toBeNull()
    expect(daysProblem(full, [1, 2, 3, 4])).toBe('Choose 2 days less. This program has 2.')
  })
  it('notices days in a row, also from Sunday to Monday', () => {
    expect([hasDaysInARow([0, 2]), hasDaysInARow([0, 6]), hasDaysInARow([3, 4])]).toEqual([false, true, true])
  })
  withCatalog('asks a start weight once, and only for new weighted exercises', () => {
    const asked = asksWeights(full, catalog, (id) => id === 'squat')
    expect(asked).toContain('bench-press')
    expect(asked).not.toContain('squat')
    expect(asked).not.toContain('plank')
  })
})
