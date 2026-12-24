import { setWeight } from '../../lib/progression'
import type { BodyPart, Exercise, Measurement, WorkoutLog } from '../../types'

export type Cell = string | number | undefined
export type Table = Cell[][]

const PARTS: [BodyPart, string][] = [['waist', 'Waist'], ['chest', 'Chest'], ['hips', 'Hips'], ['arm', 'Arm'], ['thigh', 'Thigh']]

/** One row for every finished set, oldest first. */
export function setsTable(logs: readonly WorkoutLog[], catalog: ReadonlyMap<string, Exercise>): Table {
  const rows = logs.flatMap((log) => {
    // In the order of the workout, then anything logged that is no longer in it.
    const ids = new Set([...log.items.map((i) => i.exerciseId), ...Object.keys(log.entries)])
    return [...ids].flatMap((id) => {
      const entry = log.entries[id]
      const exercise = catalog.get(id)
      const seconds = exercise?.unit === 'seconds'
      return (entry?.sets ?? []).flatMap((set, i): Table =>
        set.done ? [[log.date, log.name, exercise?.name ?? id, i + 1, setWeight(entry!, set), seconds ? undefined : set.reps, seconds ? set.reps : undefined]] : [])
    })
  })
  return [['Date', 'Workout', 'Exercise', 'Set', 'Weight (kg)', 'Reps', 'Seconds'], ...rows]
}

export function bodyTable(measurements: readonly Measurement[]): Table {
  return [
    ['Date', 'Body weight (kg)', ...PARTS.map(([, name]) => `${name} (cm)`)],
    ...measurements.map((m) => [m.date, m.weight, ...PARTS.map(([part]) => m[part])]),
  ]
}

/** The text of a CSV file. With decimalComma it is written the way Excel expects it in Czechia: 62,5 and ; between cells. */
export function toCsv(table: Table, decimalComma = false): string {
  const cell = (value: Cell) => {
    if (value === undefined) return ''
    if (typeof value === 'number') return decimalComma ? String(value).replace('.', ',') : String(value)
    // Spreadsheets run text that starts with one of these as a formula. An apostrophe in front makes it plain text.
    const safe = /^\s*[=+\-@]/.test(value) || /^[\t\r]/.test(value) ? `'${value}` : value
    return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
  }
  // Excel only reads UTF-8, and so Czech letters, when the file starts with this mark.
  return '\uFEFF' + table.map((row) => row.map(cell).join(decimalComma ? ';' : ',') + '\r\n').join('')
}
