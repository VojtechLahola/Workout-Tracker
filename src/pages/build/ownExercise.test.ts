import { describe, expect, it } from 'vitest'
import { EQUIPMENT, equipmentGroup } from './equipment'
import { formOf, newForm, readForm, sameName, usualStep, type Form } from './ownExercise'

const base = { id: 'own-1', createdAt: 5 }
const form = (more: Partial<Form> = {}): Form => ({ name: ' Sled  drag ', muscle: 'Legs', equipment: 'Other', weighted: true, unit: 'reps', step: '', ...more })

describe('own exercises', () => {
  it('begins with the name that was searched, with a capital', () => {
    expect(newForm('sled drag ').name).toBe('Sled drag')
    expect(newForm('x'.repeat(90)).name).toHaveLength(60)
  })
  it('is saved with a tidy name and the usual step', () => {
    expect(readForm(form(), base)).toEqual({ ...base, hidden: false, name: 'Sled drag', muscle: 'Legs', equipment: 'other', weighted: true, unit: 'reps', step: 2.5 })
  })
  it('reads the step, also with a comma', () => {
    expect(readForm(form({ step: '1,25' }), base)).toMatchObject({ step: 1.25 })
    for (const step of ['0', '101', 'abc', '-2', '1.234', '.', '1e1']) expect(readForm(form({ step }), base), step).toMatch(/weight step/)
    expect(readForm(form({ step: 'abc', weighted: false }), base)).toMatchObject({ step: 2.5, weighted: false })
  })
  it('says what is missing', () => {
    expect(readForm(form({ name: ' ' }), base)).toMatch(/name/)
    expect(readForm(form({ muscle: '' }), base)).toMatch(/muscle/)
    expect(readForm(form({ equipment: '' }), base)).toMatch(/what you do it with/)
  })
  it('keeps the equipment group when it is opened again', () => {
    for (const equipment of EQUIPMENT) {
      const saved = readForm(form({ equipment }), base)
      if (typeof saved === 'string') throw new Error(saved)
      expect(equipmentGroup(saved.equipment)).toBe(equipment)
      expect(formOf(saved).equipment).toBe(equipment)
    }
  })
  it('has steps that fit the equipment', () => {
    expect(usualStep({ equipment: 'Dumbbell', muscle: 'Arms' })).toBe(2)
    expect(usualStep({ equipment: 'Barbell', muscle: 'Legs' })).toBe(5)
    expect(usualStep({ equipment: '', muscle: '' })).toBe(2.5)
  })
  it('finds an exercise with the same name', () => {
    const list = [{ id: 'pull-up', name: 'Pull-up' }]
    expect(sameName('pull up', list, 'own-1')).toBe(list[0])
    expect(sameName('Pull-up', list, 'pull-up')).toBeUndefined()
    expect(sameName('Pull', list, 'own-1')).toBeUndefined()
  })
})
