// Downloads the exercise pictures and texts from RepDB (https://repdb.co) and
// prepares them for the site in public/exercises/.
//
// RepDB's licence allows its data inside an app, with a visible credit, but not
// republishing it as a dataset. That is why public/exercises/ is in .gitignore
// and every build fetches the files again from one fixed RepDB commit.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { availableParallelism, tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import sharp from 'sharp'

const COMMIT = '240f80216db18050f19d9cd8402ca126476d2b96'
const PIPELINE = 2 // raise this when the output of this script changes
const STAMP = `${COMMIT}:${PIPELINE}`
const OUT = path.resolve(import.meta.dirname, '../public/exercises')
const CATEGORIES = new Set(['strength', 'olympic', 'plyometrics'])

// Shown first on the Build a workout page.
const POPULAR = [
  'bench-press', 'squat', 'deadlift', 'ohp', 'barbell-row', 'lat-pulldown', 'incline-db-press', 'cable-fly',
  'tricep-pushdown', 'bicep-curl', 'leg-press', 'romanian-deadlift', 'pull-up', 'dips', 'lateral-raise', 'seated-cable-row',
  'leg-curl', 'leg-extension', 'hip-thrust', 'hammer-curl', 'push-up', 'db-bench-press', 'dumbbell-shoulder-press', 'face-pull',
  'standing-calf-raise', 'bulgarian-split-squat', 'front-squat', 'incline-bench-press', 'single-arm-db-row', 'barbell-curl',
  'skull-crusher', 'plank', 'hanging-leg-raise', 'cable-crunch', 'chin-ups', 'pec-deck',
]
// Everyday gym names where RepDB's differ from the design.
const NAMES = { squat: 'Back squat', ohp: 'Overhead press', 'bench-press': 'Bench press', 'tricep-pushdown': 'Triceps pushdown' }

const MUSCLE = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', upper_arms: 'Arms', lower_arms: 'Arms',
  upper_legs: 'Legs', lower_legs: 'Legs', core: 'Core', full_body: 'Full body',
}
const LOWER_BODY = new Set(['upper_legs', 'lower_legs', 'full_body'])
const BARBELL = new Set(['barbell', 'trap_bar', 'smith_machine'])

/** One increase in kg: the smallest sensible jump for the equipment. */
function stepFor(ex) {
  if (ex.equipment === 'dumbbell') return 2
  if (ex.equipment === 'kettlebell') return 4
  if (BARBELL.has(ex.equipment) && (LOWER_BODY.has(ex.body_part) || ex.id.includes('deadlift'))) return 5
  return 2.5
}

// Done without a plate or stack by default: the site starts these at "Bodyweight".
const NO_LOAD = new Set([
  'pull_up_bar', 'dip_station', 'rings', 'suspension_trainer', 'resistance_band', 'loop_band', 'bosu_ball', 'stability_ball',
  'flat_bench', 'plyo_box', 'ab_wheel', 'climbing_rope', 'assisted_pullup_machine', 'glute_ham_developer', 'jump_rope', 'wrist_roller',
])
const usesWeight = (ex) => /weighted|db-|dumbbell|barbell/.test(ex.id) || (!ex.is_bodyweight && !!ex.equipment && !NO_LOAD.has(ex.equipment))

const sentenceCase = (s) =>
  s.split(' ').map((w, i) => (/^[A-Z][a-z]*(-[A-Z][a-z]*)*$/.test(w) ? (i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()) : w)).join(' ')

/** Makes the flat pale blue background transparent so pictures sit on every color theme. */
async function cutOut(input, output) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const bg = [0, 0, 0]
  let n = 0
  for (let x = 0; x < w; x += 4) for (const y of [1, h - 2]) { const i = (y * w + x) * 4; for (let c = 0; c < 3; c++) bg[c] += data[i + c]; n++ }
  for (let c = 0; c < 3; c++) bg[c] /= n
  for (let i = 0; i < data.length; i += 4) {
    const d = Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2])
    const a = Math.min(1, Math.max(0, (d - 12) / 22))
    if (a < 1) {
      // Take the background's share out of half transparent edge pixels.
      if (a > 0) for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.max(0, (data[i + c] - bg[c] * (1 - a)) / a))
      data[i + 3] = Math.round(a * 255)
    }
  }
  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .resize(400, 400, { fit: 'contain', background: '#0000' }).webp({ quality: 80, alphaQuality: 80, effort: 2 }).toFile(output)
}

async function main() {
  const stampFile = path.join(OUT, 'stamp.txt')
  if (existsSync(stampFile) && (await readFile(stampFile, 'utf8')) === STAMP) return
  const tmp = await mkdtemp(path.join(tmpdir(), 'repdb-'))
  try {
    console.log('Downloading exercises from RepDB...')
    const res = await fetch(`https://codeload.github.com/RepDB/exercise-dataset/tar.gz/${COMMIT}`)
    if (!res.ok) throw new Error(`RepDB download failed: ${res.status}`)
    await writeFile(path.join(tmp, 'repdb.tgz'), Buffer.from(await res.arrayBuffer()))
    await promisify(execFile)('tar', ['-xzf', 'repdb.tgz', '--strip-components=1'], { cwd: tmp })
    const source = JSON.parse(await readFile(path.join(tmp, 'exercises.json'), 'utf8'))

    const next = `${OUT}.next`
    await rm(next, { recursive: true, force: true })
    await mkdir(path.join(next, 'img'), { recursive: true })
    const rank = new Map(POPULAR.map((id, i) => [id, i]))
    const jobs = []
    const details = {}
    const catalog = source.exercises.filter((e) => CATEGORIES.has(e.category)).map((e) => {
      const flat = e.images.flat
      const poses = flat.peak ? { main: flat.peak, start: flat.start } : { main: flat.main }
      for (const [pose, file] of Object.entries(poses)) if (file) jobs.push([path.join(tmp, file), path.join(next, 'img', `${e.id}-${pose}.webp`)])
      details[e.id] = { instructions: e.instructions_en, tips: e.tips_en }
      return {
        id: e.id,
        name: NAMES[e.id] ?? sentenceCase(e.name_en),
        muscle: MUSCLE[e.body_part] ?? 'Full body',
        equipment: e.equipment ? sentenceCase(e.equipment.replaceAll('_', ' ')) : 'bodyweight',
        weighted: usesWeight(e),
        unit: e.force_type === 'static' ? 'seconds' : 'reps',
        step: stepFor(e),
        poses: poses.start ? 2 : 1,
      }
    }).sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999) || a.name.localeCompare(b.name))

    const missing = POPULAR.filter((id) => !catalog.some((e) => e.id === id))
    if (missing.length) throw new Error(`Not in RepDB: ${missing.join(', ')}`)
    console.log(`Preparing ${jobs.length} pictures...`)
    await Promise.all(Array.from({ length: availableParallelism() }, async () => {
      for (let job; (job = jobs.pop()); ) await cutOut(...job)
    }))
    await writeFile(path.join(next, 'catalog.json'), JSON.stringify(catalog))
    await writeFile(path.join(next, 'details.json'), JSON.stringify(details))
    await writeFile(path.join(next, 'stamp.txt'), STAMP)
    await rm(OUT, { recursive: true, force: true })
    await rename(next, OUT)
    console.log(`Ready: ${catalog.length} exercises.`)
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}

await main()
