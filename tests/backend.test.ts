import { deleteApp, getApp, getApps } from 'firebase/app'
import { createUserWithEmailAndPassword, getAuth } from 'firebase/auth'
import { disableNetwork, enableNetwork, getFirestore } from 'firebase/firestore'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { UserError, type Backend, type UserData } from '../src/data/backend'
import { createFirebaseBackend } from '../src/data/firebase'
import type { Friendship, Session, Workout, WorkoutLog } from '../src/types'

const config = { apiKey: 'demo', authDomain: 'localhost', projectId: 'demo-nextload', appId: 'demo' }
const run = Date.now().toString(36)
const PASSWORD = 'secret-123'
const workout: Workout = { id: 'w1', name: 'Push', createdAt: 1, items: [{ exerciseId: 'bench', sets: 1, reps: 8 }] }
const log = (date: string): WorkoutLog => ({
  date, workoutId: 'w1', name: 'Push', items: workout.items, entries: { bench: { weight: 60, target: 8, sets: [{ reps: 8, done: true }] } },
})

/** One browser: a backend plus what the site would see in it. */
function open(name: string) {
  const backend: Backend = createFirebaseBackend(config, { emulator: true, name })
  const seen: { sessions: (Session | null)[]; data?: UserData; friends?: Friendship[]; errors: Error[] } = { sessions: [], errors: [] }
  backend.watchSession((s) => {
    seen.sessions.push(s)
    stop()
    if (!s) return
    const stops = [
      backend.watchUserData(s.uid, (d) => { seen.data = d }, (e) => seen.errors.push(e)),
      backend.watchFriendships(s.uid, (f) => { seen.friends = f }, (e) => seen.errors.push(e)),
    ]
    stop = () => stops.forEach((x) => x())
  })
  let stop = () => {}
  const uid = () => seen.sessions.at(-1)!.uid
  const email = `${name}-${run}@example.com`
  const username = `${name}_${run}`
  return { backend, seen, uid, email, username, signUp: () => backend.signUp({ name, username, email, password: PASSWORD }) }
}
const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 25 })
const says = (promise: Promise<unknown>, text: RegExp) =>
  expect(promise).rejects.toSatisfy((e: unknown) => e instanceof UserError && text.test(e.message))

afterAll(() => Promise.all(getApps().map(deleteApp)))

describe('backend', () => {
  const ann = open('ann')
  const ben = open('ben')
  let left = ''

  it('signs up with the session only after the profile exists', async () => {
    await until(() => expect(ann.seen.sessions).toEqual([null]))
    await ann.signUp()
    expect(ann.seen.sessions).toEqual([null, { uid: ann.uid(), email: ann.email }])
    await until(() => expect(ann.seen.data).toBeDefined())
    expect(ann.seen.data).toMatchObject({ profile: { uid: ann.uid(), name: 'ann', username: ann.username, share: true }, workouts: [], logs: [] })
    expect(ann.seen.data!.settings).toEqual({ theme: 'midnight', week: Array(7).fill(null), startWeights: {}, notes: {}, rests: {}, steps: {}, goals: {} })
    expect(ann.seen.errors).toEqual([])
  })

  it('refuses a taken username and frees the email again', async () => {
    const other = { name: 'ben', email: ben.email, password: PASSWORD }
    await says(ben.backend.signUp({ ...other, username: ann.username }), /taken/)
    expect(ben.seen.sessions).toEqual([null])
    await says(ben.backend.signUp({ ...other, username: 'a b' }), /3 to 20/)
    await ben.signUp()
    await until(() => expect(ben.seen.data?.profile.username).toBe(ben.username))
  })

  it('explains login and sign-up errors', async () => {
    const eve = open('eve')
    await says(eve.backend.logIn(ann.email, 'wrong-password'), /not right/)
    await says(eve.backend.logIn('nobody@example.com', PASSWORD), /not right/)
    await says(eve.backend.signUp({ name: 'E', username: eve.username, email: ann.email, password: PASSWORD }), /already an account/)
    await says(eve.backend.signUp({ name: 'E', username: eve.username, email: eve.email, password: '123' }), /password/)
    await says(eve.backend.signUp({ name: 'E', username: eve.username, email: 'nope', password: PASSWORD }), /valid email/)
    await eve.backend.sendPasswordReset('nobody@example.com')
    await eve.backend.sendPasswordReset(ann.email)
  })

  it('saves workouts, settings and logs', async () => {
    const { backend, seen } = ann
    const week = ['w1', null, null, null, null, null, null]
    await backend.saveWorkout(ann.uid(), workout, { week, startWeights: { bench: 40, squat: 60 } })
    await backend.updateSettings(ann.uid(), { startWeights: { bench: 45 } })
    await backend.saveLog(ann.uid(), log('2026-12-08'))
    await backend.saveLog(ann.uid(), log('2026-12-01'))
    await backend.updateProfile(ann.uid(), { name: 'Anna' })
    await until(() => {
      expect(seen.data!.workouts).toEqual([workout])
      expect(seen.data!.settings).toEqual({ theme: 'midnight', week, startWeights: { bench: 45 }, notes: {}, rests: {}, steps: {}, goals: {} })
      expect(seen.data!.logs.map((l) => l.date)).toEqual(['2026-12-01', '2026-12-08'])
      expect(seen.data!.profile.name).toBe('Anna')
    })
    await backend.deleteWorkout(ann.uid(), 'w1', Array(7).fill(null))
    await until(() => {
      expect(seen.data!.workouts).toEqual([])
      expect(seen.data!.settings.week[0]).toBeNull()
      expect(seen.data!.logs).toHaveLength(2)
    })
    await says(backend.updateProfile(ann.uid(), { name: '' }), /not allowed/)
    await until(() => expect(seen.data!.profile.name).toBe('Anna'))
  })

  it('keeps own exercises, several workouts at once, and deletes a log', async () => {
    const { backend, seen } = ann
    const own = { id: 'own-1', name: 'Sled push', muscle: 'Legs', equipment: 'machine', weighted: true, unit: 'reps', step: 5, createdAt: 1, hidden: false } as const
    await backend.saveOwnExercise(ann.uid(), own)
    await backend.saveWorkouts(ann.uid(), [{ ...workout, id: 'p1' }, { ...workout, id: 'p2', createdAt: 2 }], { week: ['p1', 'p2', null, null, null, null, null] })
    await backend.saveLog(ann.uid(), { ...log('2026-12-10'), startedAt: 1, endedAt: 2 })
    await until(() => {
      expect(seen.data!.ownExercises).toEqual([own])
      expect(seen.data!.workouts.map((w) => w.id)).toEqual(['p1', 'p2'])
      expect(seen.data!.logs.at(-1)!.endedAt).toBe(2)
    })
    await backend.deleteLog(ann.uid(), '2026-12-10')
    for (const id of ['p1', 'p2']) await backend.deleteWorkout(ann.uid(), id, Array(7).fill(null))
    await until(() => {
      expect(seen.data!.logs).toHaveLength(2)
      expect(seen.data!.workouts).toEqual([])
    })
  })

  it('does not hang when offline', async () => {
    const db = getFirestore(getApp('ann'))
    await disableNetwork(db)
    const start = Date.now()
    await ann.backend.updateSettings(ann.uid(), { theme: 'forest' })
    expect(Date.now() - start).toBeLessThan(3000)
    expect(ann.seen.data!.settings.theme).toBe('forest')
    await says(ann.backend.requestFriend(ann.uid(), ben.username), /connection/)
    await enableNetwork(db)
  })

  it('handles friend requests and shared logs', async () => {
    await says(ann.backend.requestFriend(ann.uid(), 'nobody_here'), /Nobody/)
    await says(ann.backend.requestFriend(ann.uid(), ann.username), /your own/)
    await ann.backend.requestFriend(ann.uid(), `@${ben.username.toUpperCase()}`)
    await says(ann.backend.requestFriend(ann.uid(), ben.username), /already sent/)
    await until(() => {
      expect(ann.seen.friends).toMatchObject([{ status: 'outgoing', profile: { uid: ben.uid(), username: ben.username } }])
      expect(ben.seen.friends).toMatchObject([{ status: 'incoming', profile: { name: 'Anna' } }])
    })
    expect(await ben.backend.loadFriendLogs(ann.uid())).toBeNull()

    // Asking back accepts.
    await ben.backend.requestFriend(ben.uid(), ann.username)
    await until(() => expect(ann.seen.friends![0]!.status).toBe('accepted'))
    await says(ann.backend.requestFriend(ann.uid(), ben.username), /already friends/)
    expect((await ben.backend.loadFriendLogs(ann.uid()))!.map((l) => l.date)).toEqual(['2026-12-01', '2026-12-08'])
    expect(await ann.backend.loadFriendLogs(ben.uid())).toEqual([])

    await ann.backend.updateProfile(ann.uid(), { share: false })
    expect(await ben.backend.loadFriendLogs(ann.uid())).toBeNull()

    await ben.backend.removeFriend(ben.uid(), ben.seen.friends![0]!.id)
    await until(() => expect(ann.seen.friends).toEqual([]))
    await ben.backend.requestFriend(ben.uid(), ann.username)
    await until(() => expect(ann.seen.friends).toHaveLength(1))
    await ann.backend.acceptFriend(ann.uid(), ann.seen.friends![0]!.id)
    await until(() => expect(ben.seen.friends![0]!.status).toBe('accepted'))
  })

  it('keeps a profile picture', async () => {
    const photo = `data:image/jpeg;base64,${'A'.repeat(12_000)}`
    await ann.backend.setPhoto(ann.uid(), photo)
    await until(() => expect(ann.seen.data!.profile.photo).toBe(photo))
    await says(ann.backend.setPhoto(ann.uid(), 'https://example.com/me.jpg'), /not allowed/)
    await ann.backend.setPhoto(ann.uid(), null)
    await until(() => expect(ann.seen.data!.profile).not.toHaveProperty('photo'))
  })

  it('keeps measurements', async () => {
    const { backend, seen } = ann
    await backend.saveMeasurement(ann.uid(), { date: '2026-12-08', weight: 80.5, waist: 82 })
    await backend.saveMeasurement(ann.uid(), { date: '2026-12-01', weight: 81 })
    await until(() => expect(seen.data!.measurements).toEqual([{ date: '2026-12-01', weight: 81 }, { date: '2026-12-08', weight: 80.5, waist: 82 }]))
    await backend.deleteMeasurement(ann.uid(), '2026-12-08')
    await until(() => expect(seen.data!.measurements).toHaveLength(1))
  })

  it('shares a workout by link', async () => {
    const profile = ann.seen.data!.profile
    await ann.backend.saveWorkout(ann.uid(), workout, {})
    const shared = await ann.backend.shareWorkout(profile, workout)
    expect(await ben.backend.loadShared(shared.id)).toEqual(shared)
    expect(await open('visitor').backend.loadShared(shared.id)).toEqual(shared)
    expect(await ben.backend.loadShared('missing')).toBeNull()
    // The same link again, with the newer name.
    expect(await ann.backend.shareWorkout(profile, { ...workout, name: 'Push 2' })).toMatchObject({ id: shared.id, name: 'Push 2' })
    expect(await ann.backend.loadMyShares(ann.uid())).toHaveLength(1)
    expect(await ben.backend.loadMyShares(ben.uid())).toEqual([])
    await ann.backend.stopSharing(ann.uid(), 'w1')
    expect(await ben.backend.loadShared(shared.id)).toBeNull()
    // Deleting the workout stops sharing too.
    const again = await ann.backend.shareWorkout(profile, workout)
    await ann.backend.deleteWorkout(ann.uid(), 'w1', Array(7).fill(null))
    expect(await ben.backend.loadShared(again.id)).toBeNull()
    // Left over for the test that deletes the account.
    left = (await ann.backend.shareWorkout(profile, workout)).id
  })

  it('logs out and in again', async () => {
    await ann.backend.logOut()
    expect(ann.seen.sessions.at(-1)).toBeNull()
    ann.seen.data = undefined
    await ann.backend.logIn(ann.email, PASSWORD)
    await until(() => expect(ann.seen.data?.logs).toHaveLength(2))
  })

  it('removes a half-made account at login', async () => {
    const email = `half-${run}@example.com`
    const half = open('half')
    await createUserWithEmailAndPassword(getAuth(getApp('ben')), email, PASSWORD)
    await says(half.backend.logIn(email, PASSWORD), /does not exist any more/)
    expect(half.seen.sessions).toEqual([null])
    await says(half.backend.logIn(email, PASSWORD), /not right/)
    await ben.backend.logIn(ben.email, PASSWORD)
  })

  it('deletes the account and everything in it', async () => {
    await says(ann.backend.deleteAccount('wrong-password'), /password is not right/)
    expect(ann.seen.data!.logs).toHaveLength(2)
    await ann.backend.deleteAccount(PASSWORD)
    await until(() => expect(ann.seen.sessions.at(-1)).toBeNull())
    await until(() => expect(ben.seen.friends).toEqual([]))
    await says(ann.backend.logIn(ann.email, PASSWORD), /not right/)
    expect(await ben.backend.loadShared(left)).toBeNull()
    // The email and the username are free again.
    ann.seen.data = undefined
    await ann.signUp()
    await until(() => expect(ann.seen.data?.logs).toEqual([]))
  })
})
