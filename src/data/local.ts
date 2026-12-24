import type { Friendship, Profile, Session, SharedWorkout, WorkoutLog } from '../types'
import { addDays, todayKey } from '../lib/dates'
import { OFFENSIVE, isOffensive } from '../lib/names'
import { DEFAULT_SETTINGS, USERNAME, UserError, cleanUsername, type Backend, type UserData } from './backend'

const KEY = 'nextload-local-1'
const UID = 'local'

interface State {
  session: Session | null
  data: UserData | null
  friendships: Friendship[]
  shared?: SharedWorkout[]
}

const person = (uid: string, name: string, share = true): Profile => ({ uid, name, username: name.toLowerCase(), share, createdAt: Date.parse('2026-10-01') })

const sampleFriends = (): Friendship[] => [
  { id: 'local_alex', profile: person('alex', 'Alex'), status: 'accepted' },
  { id: 'local_robin', profile: person('robin', 'Robin', false), status: 'accepted' },
  { id: 'local_charlie', profile: person('charlie', 'Charlie'), status: 'incoming' },
]

/** Three months of made-up training for the sample friend. */
function sampleLogs(): WorkoutLog[] {
  const plan: [string, number, number, number][] = [['bench-press', 62.5, 2.5, 6], ['squat', 85, 5, 6], ['deadlift', 100, 5, 5], ['ohp', 35, 2.5, 8]]
  return Array.from({ length: 12 }, (_, i): WorkoutLog => ({
    date: addDays(todayKey(), -80 + i * 7), workoutId: 'full', name: 'Full body',
    items: plan.map(([exerciseId, , , reps]) => ({ exerciseId, sets: 3, reps })),
    entries: Object.fromEntries(plan.map(([id, start, step, reps]) => [id, {
      weight: start + Math.floor(i / 3) * step, target: reps, sets: Array.from({ length: 3 }, () => ({ reps, done: true })),
    }])),
  }))
}

/** Keeps everything in this browser. The password is never stored or checked. */
export function createLocalBackend(storage: Storage = localStorage): Backend {
  const listeners = new Set<() => void>()
  let state: State = { session: null, data: null, friendships: [] }
  const read = () => {
    try {
      const raw = storage.getItem(KEY)
      if (raw) state = JSON.parse(raw) as State
      // Saved before these existed.
      if (state.data) {
        state.data.measurements ??= []
        state.data.ownExercises ??= []
        state.data.settings = { ...DEFAULT_SETTINGS, ...state.data.settings }
      }
    } catch { /* unreadable or blocked storage: keep what is in memory */ }
  }
  read()
  globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY) { read(); listeners.forEach((l) => l()) } })

  const commit = (next: State) => {
    state = next
    try { storage.setItem(KEY, JSON.stringify(state)) } catch { /* full or blocked: keep going in memory */ }
    listeners.forEach((l) => l())
  }
  const change = (fn: (data: UserData) => UserData) => { if (state.data) commit({ ...state, data: fn(state.data) }) }
  const watch = (emit: () => void) => {
    listeners.add(emit)
    queueMicrotask(() => listeners.has(emit) && emit())
    return () => { listeners.delete(emit) }
  }
  const upsert = <T,>(list: T[], item: T, same: (a: T) => boolean) => (list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item])

  return {
    kind: 'local',
    watchSession(onChange) {
      let last: Session | null | undefined
      return watch(() => { if (state.session !== last) onChange((last = state.session)) })
    },
    async signUp({ name, username, email }) {
      const handle = cleanUsername(username)
      if (!name.trim()) throw new UserError('Enter your name.')
      if (!USERNAME.test(handle)) throw new UserError('Use 3 to 20 letters, digits or underscores for the username.')
      if (isOffensive(name) || isOffensive(handle)) throw new UserError(OFFENSIVE)
      if (state.data) throw new UserError('This browser already has an account. Log in instead.')
      commit({
        session: { uid: UID, email },
        data: { profile: { uid: UID, name: name.trim(), username: handle, share: true, createdAt: Date.now() }, settings: DEFAULT_SETTINGS, workouts: [], logs: [], measurements: [], ownExercises: [] },
        friendships: sampleFriends(),
        // Someone may sign up to copy a workout that was shared in this browser.
        shared: state.shared ?? [],
      })
    },
    async logIn(email) {
      if (!state.data) throw new UserError('There is no account in this browser yet. Create one first.')
      commit({ ...state, session: { uid: UID, email } })
    },
    async logOut() { commit({ ...state, session: null }) },
    async sendPasswordReset() { /* nothing to reset here */ },
    async deleteAccount() { commit({ session: null, data: null, friendships: [] }) },

    watchAccess(_uid, onData) {
      queueMicrotask(() => onData({ admin: false, blocked: false }))
      return () => {}
    },
    watchUserData(_uid, onData) {
      let last: UserData | null = null
      return watch(() => { if (state.data && state.data !== last) onData((last = state.data)) })
    },
    async updateProfile(_uid, patch) {
      if (patch.name && isOffensive(patch.name)) throw new UserError(OFFENSIVE)
      change((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
    },
    async setPhoto(_uid, photo) {
      change((d) => {
        const { photo: _old, ...profile } = d.profile
        return { ...d, profile: photo ? { ...profile, photo } : profile }
      })
    },
    async updateSettings(_uid, patch) { change((d) => ({ ...d, settings: { ...d.settings, ...patch } })) },
    async saveWorkout(_uid, workout, patch) {
      change((d) => ({ ...d, workouts: upsert(d.workouts, workout, (w) => w.id === workout.id), settings: { ...d.settings, ...patch } }))
    },
    async saveWorkouts(uid, workouts, patch) { for (const w of workouts) await this.saveWorkout(uid, w, patch) },
    async deleteWorkout(_uid, id, week) {
      change((d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id), settings: { ...d.settings, week } }))
      commit({ ...state, shared: (state.shared ?? []).filter((s) => s.workoutId !== id) })
    },
    async saveLog(_uid, log) {
      change((d) => ({ ...d, logs: upsert(d.logs, log, (l) => l.date === log.date).sort((a, b) => (a.date < b.date ? -1 : 1)) }))
    },
    async deleteLog(_uid, date) { change((d) => ({ ...d, logs: d.logs.filter((l) => l.date !== date) })) },
    async saveOwnExercise(_uid, exercise) { change((d) => ({ ...d, ownExercises: upsert(d.ownExercises, exercise, (e) => e.id === exercise.id) })) },

    async saveMeasurement(_uid, m) {
      change((d) => ({ ...d, measurements: upsert(d.measurements, m, (x) => x.date === m.date).sort((a, b) => (a.date < b.date ? -1 : 1)) }))
    },
    async deleteMeasurement(_uid, date) { change((d) => ({ ...d, measurements: d.measurements.filter((m) => m.date !== date) })) },

    async shareWorkout(profile, workout) {
      const old = state.shared?.find((s) => s.workoutId === workout.id)
      const shared: SharedWorkout = {
        id: old?.id ?? crypto.randomUUID(), workoutId: workout.id, owner: profile.uid, by: profile.name, name: workout.name, items: workout.items, createdAt: Date.now(),
      }
      commit({ ...state, shared: upsert(state.shared ?? [], shared, (s) => s.id === shared.id) })
      return shared
    },
    async stopSharing(_uid, workoutId) { commit({ ...state, shared: (state.shared ?? []).filter((s) => s.workoutId !== workoutId) }) },
    async loadMyShares() { return state.shared ?? [] },
    async loadShared(id) { return state.shared?.find((s) => s.id === id) ?? null },

    watchFriendships(_uid, onData) {
      let last: Friendship[] | undefined
      return watch(() => { if (state.friendships !== last) onData((last = state.friendships)) })
    },
    async requestFriend(_uid, username) {
      const handle = cleanUsername(username)
      if (!USERNAME.test(handle)) throw new UserError('Enter a username, for example alex_92.')
      if (handle === state.data?.profile.username) throw new UserError('That is your own username.')
      if (state.friendships.some((f) => f.profile.username === handle)) throw new UserError('You already have a friend or request with that username.')
      commit({ ...state, friendships: [...state.friendships, { id: `local_${handle}`, profile: person(handle, handle), status: 'outgoing' }] })
    },
    async acceptFriend(_uid, id) { commit({ ...state, friendships: state.friendships.map((f) => (f.id === id ? { ...f, status: 'accepted' } : f)) }) },
    async removeFriend(_uid, id) { commit({ ...state, friendships: state.friendships.filter((f) => f.id !== id) }) },
    async loadFriendLogs(uid) { return uid === 'alex' ? sampleLogs() : uid === 'robin' ? null : [] },

    // There are no other people in this browser, so there is nothing to manage.
    async loadPeople() { return [] },
    async renamePerson() {},
    async setBlocked() {},
  }
}
