import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Exercise } from '../../types'
import { musclesLabel, readStart, startFromCopy, TEMPLATES } from './templates'

// The catalog is downloaded before a build and is not in git.
const FILE = 'public/exercises/catalog.json'
const catalog = new Map(existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Exercise[]).map((e) => [e.id, e]) : [])
const withCatalog = it.skipIf(!catalog.size)

describe('ready-made workouts', () => {
  withCatalog.each(TEMPLATES)('$name uses exercises that exist', ({ items }) => {
    expect(items.map((i) => i.exerciseId).filter((id) => !catalog.has(id))).toEqual([])
  })
  withCatalog('needs only what the name says', () => {
    const equipment = (name: string) => new Set(TEMPLATES.find((t) => t.name === name)!.items.map((i) => catalog.get(i.exerciseId)!.equipment))
    expect(equipment('Dumbbells at home')).toEqual(new Set(['dumbbell']))
    expect(equipment('No equipment')).toEqual(new Set(['bodyweight']))
  })
  withCatalog('names the muscles, most trained first', () => {
    expect(musclesLabel(TEMPLATES[1]!.items, catalog)).toBe('Chest, shoulders, arms')
  })
  it('has every exercise once', () => {
    for (const { items } of TEMPLATES) expect(new Set(items.map((i) => i.exerciseId)).size).toBe(items.length)
  })
})

describe('start of a new workout', () => {
  it('keeps the name of a copy within 30 characters', () => {
    const copy = (name: string) => startFromCopy({ id: 'a', name, items: [], createdAt: 1 }).name
    expect(copy('Push day')).toBe('Push day copy')
    expect(copy('x'.repeat(30))).toBe(`${'x'.repeat(25)} copy`)
  })
  it('ignores router state that is something else', () => {
    expect(readStart(null)).toBeNull()
    expect(readStart({ start: 'x' })).toBeNull()
  })
})
