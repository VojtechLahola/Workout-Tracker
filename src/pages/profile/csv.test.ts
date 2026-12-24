import { describe, expect, it } from 'vitest'
import type { Exercise, WorkoutLog } from '../../types'
import { bodyTable, setsTable, toCsv } from './csv'

const exercise = (id: string, name: string, unit: Exercise['unit'] = 'reps'): [string, Exercise] =>
  [id, { id, name, muscle: 'Chest', equipment: '', weighted: true, unit, step: 2.5, poses: 1 }]
const catalog = new Map([exercise('bench', 'Bench press'), exercise('plank', 'Plank', 'seconds')])

describe('setsTable', () => {
  const log: WorkoutLog = {
    date: '2026-12-01', workoutId: 'a', name: 'Push day',
    items: [{ exerciseId: 'plank', sets: 1, reps: 45 }, { exerciseId: 'bench', sets: 3, reps: 6 }, { exerciseId: 'skipped', sets: 3, reps: 6 }],
    entries: {
      bench: { weight: 60, target: 6, sets: [{ reps: 6, done: true, weight: 40 }, { reps: 6, done: false }, { reps: 5, done: true }] },
      plank: { weight: 0, target: 45, sets: [{ reps: 45, done: true }] },
      gone: { weight: 10, target: 8, sets: [{ reps: 8, done: true }] },
    },
  }
  it('has a row for every finished set with its own weight, in the order of the workout', () => {
    expect(setsTable([log], catalog).slice(1)).toEqual([
      ['2026-12-01', 'Push day', 'Plank', 1, 0, undefined, 45],
      ['2026-12-01', 'Push day', 'Bench press', 1, 40, 6, undefined],
      ['2026-12-01', 'Push day', 'Bench press', 3, 60, 5, undefined],
      ['2026-12-01', 'Push day', 'gone', 1, 10, 8, undefined],
    ])
  })
  it('only has titles without workouts', () => expect(setsTable([], catalog)).toHaveLength(1))
})

it('bodyTable leaves out what was not measured', () => {
  expect(bodyTable([{ date: '2026-12-01', weight: 80.5, arm: 36 }])[1]).toEqual(['2026-12-01', 80.5, undefined, undefined, undefined, 36, undefined])
})

describe('toCsv', () => {
  const line = (...row: (string | number | undefined)[]) => toCsv([row]).slice(1, -2)
  it('starts with a byte order mark and ends every line', () => expect(toCsv([['Dřep', 1], ['Tlak', 2]])).toBe('\uFEFFDřep,1\r\nTlak,2\r\n'))
  it('quotes separators, quotes and line breaks', () => {
    expect(line('a,b', 'a;b', 'say "hi"', 'a\nb', 'plain', undefined)).toBe('"a,b","a;b","say ""hi""","a\nb",plain,')
  })
  it('turns formulas into text, but not numbers', () => {
    expect(line('=1+1', '+1', '-1', '@SUM(A1)', ' =1', '\t=1', -1, 'Pull-up')).toBe("'=1+1,'+1,'-1,'@SUM(A1),' =1,'\t=1,-1,Pull-up")
    expect(line('=HYPERLINK("x","y")')).toBe('"\'=HYPERLINK(""x"",""y"")"')
  })
  it('can use a decimal comma', () => expect(toCsv([['A', 62.5]], true).slice(1)).toBe('A;62,5\r\n'))
})
