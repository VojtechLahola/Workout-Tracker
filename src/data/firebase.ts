import { initializeApp } from 'firebase/app'
import {
  EmailAuthProvider, browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, indexedDBLocalPersistence,
  initializeAuth, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDoc, getDocFromServer, getDocs, getDocsFromServer, initializeFirestore,
  memoryLocalCache, onSnapshot, orderBy, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, setDoc, updateDoc,
  where, writeBatch, type DocumentReference, type WriteBatch,
} from 'firebase/firestore'
import { OFFENSIVE, isOffensive } from '../lib/names'
import type { Friendship, Measurement, OwnExercise, Person, Profile, Session, Settings, SharedWorkout, Workout, WorkoutLog } from '../types'
import { DEFAULT_SETTINGS, USERNAME, UserError, cleanItems, cleanUsername, type Backend, type UserData } from './backend'
import type { FirebaseConfig } from './config'

/** A friendship as it is stored. The id is both uids, smallest first, joined by "_". */
interface StoredFriendship {
  users: [string, string]
  from: string
  status: 'pending' | 'accepted'
  createdAt: number
}

const OFFLINE = 'No connection. Check your internet and try again.'
const TAKEN = 'That username is taken. Try another one.'
const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email or password is not right.',
  'auth/wrong-password': 'That email or password is not right.',
  'auth/user-not-found': 'That email or password is not right.',
  'auth/user-disabled': 'This account is turned off.',
  'auth/email-already-in-use': 'There is already an account with that email. Log in instead.',
  'auth/weak-password': 'Use a longer password, at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Use a stronger password.',
  'auth/missing-password': 'Enter your password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-email': 'Enter your email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': OFFLINE,
  unavailable: OFFLINE,
  'permission-denied': 'That was not allowed. Reload the page and try again.',
}
const codeOf = (error: unknown) => (error as { code?: string } | null)?.code ?? ''

/** Runs fn and turns the Firebase errors we know into messages for the user. */
async function friendly<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    const message = MESSAGES[codeOf(error)]
    throw message ? new UserError(message, { cause: error }) : error
  }
}

/**
 * Firestore shows a write on this device right away, but its promise waits for the server, so offline it never ends.
 * We wait a moment, to catch a refusal and let the page get the new data, then carry on. Firestore sends the write once there is a connection.
 */
const WAIT = 1500
function settle(write: Promise<void>): Promise<void> {
  let waiting = true
  write.catch((error) => { if (!waiting) console.error('A saved change was refused later', error) })
  const moment = new Promise<void>((resolve) => setTimeout(resolve, globalThis.navigator?.onLine === false ? 100 : WAIT))
  return friendly(() => Promise.race([write, moment])).finally(() => { waiting = false })
}

/** `name` is only needed to open more than one backend at once, as the tests do. */
export function createFirebaseBackend(config: FirebaseConfig, { emulator = false, name }: { emulator?: boolean; name?: string } = {}): Backend {
  const app = initializeApp(config, name)
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
  const db = initializeFirestore(app, {
    // Keeps data for offline use and shares it between tabs. When the browser blocks storage, Firebase itself falls back to memory.
    localCache: typeof indexedDB === 'undefined' ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  })
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }

  const profileRef = (uid: string) => doc(db, 'profiles', uid)
  const usernameRef = (username: string) => doc(db, 'usernames', username)
  const settingsRef = (uid: string) => doc(db, 'users', uid)
  const workoutsRef = (uid: string) => collection(db, 'users', uid, 'workouts')
  const logsRef = (uid: string) => collection(db, 'users', uid, 'logs')
  const exercisesRef = (uid: string) => collection(db, 'users', uid, 'exercises')
  const measurementsRef = (uid: string) => collection(db, 'users', uid, 'measurements')
  const sharedRef = (id: string) => doc(db, 'shared', id)
  const sharesOf = (uid: string) => query(collection(db, 'shared'), where('owner', '==', uid))
  const toShared = (id: string, data: object): SharedWorkout => {
    const shared = data as Omit<SharedWorkout, 'id'>
    return { ...shared, id, items: cleanItems(shared.items) }
  }
  const blockRef = (uid: string) => doc(db, 'blocks', uid)
  const friendshipRef = (id: string) => doc(db, 'friendships', id)
  const friendshipsOf = (uid: string) => query(collection(db, 'friendships'), where('users', 'array-contains', uid))

  // While signing up or logging in, the new session is held back until we know that its profile exists.
  let held = false
  const sessionWatchers = new Set<() => void>()
  async function holdSession<T>(fn: () => Promise<T>): Promise<T> {
    held = true
    try {
      return await fn()
    } finally {
      held = false
      sessionWatchers.forEach((emit) => emit())
    }
  }

  /** mergeFields replaces each given field as a whole. Plain merge would keep start weights that were removed. */
  function patchSettings(batch: WriteBatch, uid: string, patch: Partial<Settings>) {
    const mergeFields = Object.entries(patch).filter(([, value]) => value !== undefined).map(([key]) => key)
    if (mergeFields.length) batch.set(settingsRef(uid), patch, { mergeFields })
  }

  async function deleteAll(refs: DocumentReference[]) {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db)
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref))
      await batch.commit()
    }
  }

  const accept = (id: string) => settle(updateDoc(friendshipRef(id), { status: 'accepted' }))

  return {
    kind: 'firebase',

    watchSession(onChange) {
      let ready = false
      let last: string | null | undefined
      const emit = () => {
        const user = auth.currentUser
        const uid = user?.uid ?? null
        if (held || !ready || uid === last) return
        last = uid
        onChange(user && ({ uid: user.uid, email: user.email ?? '' } satisfies Session))
      }
      sessionWatchers.add(emit)
      const stop = onAuthStateChanged(auth, () => { ready = true; emit() })
      return () => { sessionWatchers.delete(emit); stop() }
    },

    signUp: (input) => friendly(async () => {
      const name = input.name.trim()
      const username = cleanUsername(input.username)
      if (!name) throw new UserError('Enter your name.')
      if (name.length > 40) throw new UserError('Use at most 40 characters for your name.')
      if (!USERNAME.test(username)) throw new UserError('Use 3 to 20 letters, digits or underscores for the username.')
      if (isOffensive(name) || isOffensive(username)) throw new UserError(OFFENSIVE)
      await holdSession(async () => {
        const { user } = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password)
        try {
          // Usernames can only be read when signed in, so this check comes after creating the user.
          // A transaction fails when offline, where a batch would wait.
          await runTransaction(db, async (tx) => {
            if ((await tx.get(usernameRef(username))).exists()) throw new UserError(TAKEN)
            tx.set(usernameRef(username), { uid: user.uid })
            tx.set(profileRef(user.uid), { name, username, share: true, createdAt: Date.now() } satisfies Omit<Profile, 'uid'>)
            tx.set(settingsRef(user.uid), DEFAULT_SETTINGS)
          })
        } catch (error) {
          // Free the email again so the person can retry. If this fails too, logIn cleans up later.
          await deleteUser(user).catch(() => signOut(auth))
          throw error
        }
      })
    }),

    logIn: (email, password) => friendly(() => holdSession(async () => {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password)
      // An account without a profile was left half made or half deleted. Remove the rest of it.
      const profile = await getDocFromServer(profileRef(user.uid)).catch(() => null)
      if (profile && !profile.exists()) {
        await deleteUser(user).catch(() => signOut(auth))
        throw new UserError('That account does not exist any more. Create a new one.')
      }
    })),

    logOut: () => friendly(() => signOut(auth)),

    sendPasswordReset: (email) => friendly(async () => {
      try {
        await sendPasswordResetEmail(auth, email.trim())
      } catch (error) {
        // Do not tell whether an account exists.
        if (codeOf(error) !== 'auth/user-not-found') throw error
      }
    }),

    // The profile goes after the data and the login goes last, so after a failure the person can simply try again.
    deleteAccount: (password) => friendly(async () => {
      const user = auth.currentUser
      if (!user?.email) throw new UserError('Log in again first.')
      try {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
      } catch (error) {
        const wrong = ['auth/invalid-credential', 'auth/wrong-password'].includes(codeOf(error))
        throw wrong ? new UserError('That password is not right.') : error
      }
      const { uid } = user
      for (const source of [logsRef(uid), workoutsRef(uid), measurementsRef(uid), exercisesRef(uid), sharesOf(uid), friendshipsOf(uid)]) {
        await deleteAll((await getDocsFromServer(source)).docs.map((d) => d.ref))
      }
      const profile = await getDocFromServer(profileRef(uid))
      await deleteAll([settingsRef(uid), ...(profile.exists() ? [profile.ref, usernameRef(profile.get('username') as string)] : [])])
      await deleteUser(user)
    }),

    watchAccess(uid, onData, onError) {
      let admin: boolean | undefined
      let blocked: boolean | undefined
      const update = () => { if (admin !== undefined && blocked !== undefined) onData({ admin, blocked }) }
      const stops = [
        onSnapshot(doc(db, 'admins', uid), (snap) => { admin = snap.exists(); update() }, onError),
        onSnapshot(blockRef(uid), (snap) => { blocked = snap.exists(); update() }, onError),
      ]
      return () => stops.forEach((stop) => stop())
    },

    watchUserData(uid, onData, onError) {
      const parts: Partial<UserData> = {}
      let missing: ReturnType<typeof setTimeout> | undefined
      const update = (part: Partial<UserData>) => {
        Object.assign(parts, part)
        const { profile, settings, workouts, logs, measurements, ownExercises } = parts
        if (profile && settings && workouts && logs && measurements && ownExercises) onData({ profile, settings, workouts, logs, measurements, ownExercises })
      }
      const stops = [
        onSnapshot(profileRef(uid), (snap) => {
          clearTimeout(missing)
          if (snap.exists()) update({ profile: { ...(snap.data() as Omit<Profile, 'uid'>), uid } })
          // Another tab may still be signing up, so wait a little. After that the account is broken: go back to the login page.
          else if (!snap.metadata.fromCache) missing = setTimeout(() => void signOut(auth), 10_000)
        }, onError),
        onSnapshot(settingsRef(uid), (snap) => update({ settings: { ...DEFAULT_SETTINGS, ...(snap.data() as Partial<Settings> | undefined) } }), onError),
        onSnapshot(query(workoutsRef(uid), orderBy('createdAt')), (snap) => update({ workouts: snap.docs.map((d) => d.data() as Workout) }), onError),
        // Sorted by document id, which is the date.
        onSnapshot(logsRef(uid), (snap) => update({ logs: snap.docs.map((d) => d.data() as WorkoutLog) }), onError),
        onSnapshot(measurementsRef(uid), (snap) => update({ measurements: snap.docs.map((d) => d.data() as Measurement) }), onError),
        onSnapshot(query(exercisesRef(uid), orderBy('createdAt')), (snap) => update({ ownExercises: snap.docs.map((d) => d.data() as OwnExercise) }), onError),
      ]
      return () => { clearTimeout(missing); stops.forEach((stop) => stop()) }
    },

    async updateProfile(uid, patch) {
      if (patch.name && isOffensive(patch.name)) throw new UserError(OFFENSIVE)
      await settle(updateDoc(profileRef(uid), patch))
    },
    setPhoto: (uid, photo) => settle(updateDoc(profileRef(uid), { photo: photo ?? deleteField() })),
    updateSettings(uid, patch) {
      const batch = writeBatch(db)
      patchSettings(batch, uid, patch)
      return settle(batch.commit())
    },
    saveWorkout(uid, workout, patch) { return this.saveWorkouts(uid, [workout], patch) },
    saveWorkouts(uid, workouts, patch) {
      const batch = writeBatch(db)
      workouts.forEach((workout) => batch.set(doc(workoutsRef(uid), workout.id), workout))
      patchSettings(batch, uid, patch)
      return settle(batch.commit())
    },
    async deleteWorkout(uid, workoutId, week) {
      const batch = writeBatch(db)
      batch.delete(doc(workoutsRef(uid), workoutId))
      // Offline this only finds shares that were loaded before.
      const shares = await getDocs(sharesOf(uid)).catch(() => null)
      shares?.docs.filter((d) => d.get('workoutId') === workoutId).forEach((d) => batch.delete(d.ref))
      patchSettings(batch, uid, { week })
      return settle(batch.commit())
    },
    saveLog: (uid, log) => settle(setDoc(doc(logsRef(uid), log.date), log)),
    deleteLog: (uid, date) => settle(deleteDoc(doc(logsRef(uid), date))),
    saveOwnExercise: (uid, exercise) => settle(setDoc(doc(exercisesRef(uid), exercise.id), exercise)),

    saveMeasurement: (uid, measurement) => settle(setDoc(doc(measurementsRef(uid), measurement.date), measurement)),
    deleteMeasurement: (uid, date) => settle(deleteDoc(doc(measurementsRef(uid), date))),

    shareWorkout: (profile, workout) => friendly(async () => {
      if (isOffensive(workout.name)) throw new UserError('That workout name is not allowed here. Change it before you share the workout.')
      const existing = (await getDocsFromServer(sharesOf(profile.uid))).docs.find((d) => d.get('workoutId') === workout.id)
      const ref = existing?.ref ?? doc(collection(db, 'shared'))
      const shared: Omit<SharedWorkout, 'id'> = {
        workoutId: workout.id, owner: profile.uid, by: profile.name, name: workout.name, items: workout.items, createdAt: Date.now(),
      }
      // Waits for the server, because a link that is not saved yet would not work for anyone.
      await setDoc(ref, shared)
      return { ...shared, id: ref.id }
    }),
    stopSharing: (uid, workoutId) => friendly(async () => {
      const shares = await getDocsFromServer(sharesOf(uid))
      await deleteAll(shares.docs.filter((d) => d.get('workoutId') === workoutId).map((d) => d.ref))
    }),
    loadMyShares: (uid) => friendly(async () => (await getDocs(sharesOf(uid))).docs.map((d) => toShared(d.id, d.data()))),
    loadShared: (id) => friendly(async () => {
      try {
        const snap = await getDocFromServer(sharedRef(id))
        return snap.exists() ? toShared(snap.id, snap.data()) : null
      } catch (error) {
        if (codeOf(error) === 'permission-denied') return null
        throw error
      }
    }),

    watchFriendships(uid, onData, onError) {
      let round = 0
      const stop = onSnapshot(friendshipsOf(uid), async (snap) => {
        const mine = ++round
        const friendships = await Promise.all(snap.docs.map(async (d): Promise<Friendship | null> => {
          const { users, from, status } = d.data() as StoredFriendship
          const other = users[0] === uid ? users[1] : users[0]
          // Skipped when the profile was deleted, or when we are offline and never loaded it.
          const profile = await getDoc(profileRef(other)).catch(() => null)
          if (!profile?.exists()) return null
          return {
            id: d.id,
            profile: { ...(profile.data() as Omit<Profile, 'uid'>), uid: other },
            status: status === 'accepted' ? 'accepted' : from === uid ? 'outgoing' : 'incoming',
          }
        }))
        // Ignore this answer when a newer one is on its way.
        if (mine === round) onData(friendships.filter((f) => f !== null))
      }, onError)
      return () => { round++; stop() }
    },

    requestFriend: (uid, input) => friendly(async () => {
      const username = cleanUsername(input)
      if (!USERNAME.test(username)) throw new UserError('Enter a username, for example alex_92.')
      const found = await getDocFromServer(usernameRef(username))
      if (!found.exists()) throw new UserError('Nobody has that username. Check the spelling.')
      const other = found.get('uid') as string
      if (other === uid) throw new UserError('That is your own username.')

      const users: [string, string] = uid < other ? [uid, other] : [other, uid]
      const id = users.join('_')
      const existing = (await getDocsFromServer(friendshipsOf(uid))).docs.find((d) => d.id === id)?.data() as StoredFriendship | undefined
      if (existing?.status === 'accepted') throw new UserError('You are already friends.')
      if (existing?.from === uid) throw new UserError('You already sent a request to this person.')
      if (existing) return accept(id)
      await settle(setDoc(friendshipRef(id), { users, from: uid, status: 'pending', createdAt: Date.now() } satisfies StoredFriendship))
    }),
    acceptFriend: (_uid, id) => accept(id),
    removeFriend: (_uid, id) => settle(deleteDoc(friendshipRef(id))),

    loadFriendLogs: (friendUid) => friendly(async () => {
      try {
        const snap = await getDocs(logsRef(friendUid))
        // Offline without a saved copy looks the same as "no logs", so say what is wrong.
        if (snap.empty && snap.metadata.fromCache) throw new UserError(OFFLINE)
        return snap.docs.map((d) => d.data() as WorkoutLog)
      } catch (error) {
        if (codeOf(error) === 'permission-denied') return null
        throw error
      }
    }),

    loadPeople: () => friendly(async () => {
      const [profiles, blocks] = await Promise.all([getDocsFromServer(collection(db, 'profiles')), getDocsFromServer(collection(db, 'blocks'))])
      const blocked = new Set(blocks.docs.map((d) => d.id))
      return profiles.docs
        .map((d): Person => ({ ...(d.data() as Omit<Profile, 'uid'>), uid: d.id, blocked: blocked.has(d.id) }))
        .sort((a, b) => b.createdAt - a.createdAt)
    }),
    renamePerson: (person, newName, newUsername) => friendly(async () => {
      const name = newName.trim()
      const username = cleanUsername(newUsername)
      if (!name) throw new UserError('Enter a name.')
      if (!USERNAME.test(username)) throw new UserError('Use 3 to 20 letters, digits or underscores for the username.')
      if (isOffensive(name) || isOffensive(username)) throw new UserError(OFFENSIVE)
      await runTransaction(db, async (tx) => {
        if (username !== person.username) {
          if ((await tx.get(usernameRef(username))).exists()) throw new UserError(TAKEN)
          tx.set(usernameRef(username), { uid: person.uid })
          tx.delete(usernameRef(person.username))
        }
        tx.update(profileRef(person.uid), { name, username })
      })
    }),
    setBlocked: (uid, blocked, adminUid) =>
      settle(blocked ? setDoc(blockRef(uid), { by: adminUid, createdAt: Date.now() }) : deleteDoc(blockRef(uid))),
  }
}
