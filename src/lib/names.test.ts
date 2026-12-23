import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ANYWHERE, AS_WORD, isOffensive } from './names'

describe('isOffensive', () => {
  it.each(['fuck_you', 'F.U.C.K', 'xXfuckXx', 'sh1t', 'Big Shit', 'n1gg3r', 'Adolf Hitler', 'Kurva', 'čurák', 'piča', 'k0k0t_1', 'nazi_88'])('refuses %s', (name) => {
    expect(isOffensive(name)).toBe(true)
  })
  it.each(['Vojtěch', 'anna_1', 'Nazir', 'Takeshita', 'Siriporn', 'Dick Novák', 'therapist', 'Picasso', 'montenegro', 'Grape', 'Zdeněk Kurka', 'Jiří Debilek'])('allows %s', (name) => {
    expect(isOffensive(name)).toBe(false)
  })
})

it('uses the same words as firestore.rules', () => {
  const rules = readFileSync('firestore.rules', 'utf8')
  expect(rules).toContain(`(${ANYWHERE})`)
  expect(rules).toContain(`(${AS_WORD})`)
})
