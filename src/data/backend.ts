import type { Access, DateKey, Friendship, Measurement, OwnExercise, Person, Profile, Session, Settings, SharedWorkout, Workout, WorkoutItem, WorkoutLog } from '../types'

export type Unsubscribe = () => void

/** An error whose message can be shown to the user as it is. */
export class UserError extends Error {}

export interface UserData {
  profile: Profile
  settings: Settings
  /** Oldest first. */
  workouts: Workout[]
  /** Oldest first. */
  logs: WorkoutLog[]
  /** Oldest first. */
  measurements: Measurement[]
  /** Oldest first, hidden ones included. */
  ownExercises: OwnExercise[]
}

/**
 * Everything the site stores goes through this interface. Pages never import Firebase.
 *  - firebase.ts: the real one (accounts, sync between devices, friends)
 *  - local.ts:    keeps everything in this browser, with sample friends. Used until Firebase is configured, and for development.
 *
 * Methods reject with a UserError when the message is meant for the user. Writes work offline and show up in
 * watchUserData right away.
 */
export interface Backend {
  readonly kind: 'firebase' | 'local'

  watchSession(onChange: (session: Session | null) => void): Unsubscribe
  signUp(input: { name: string; username: string; email: string; password: string }): Promise<void>
  logIn(email: string, password: string): Promise<void>
  logOut(): Promise<void>
  sendPasswordReset(email: string): Promise<void>
  /** Deletes the account and all of its data. */
  deleteAccount(password: string): Promise<void>

  watchAccess(uid: string, onData: (access: Access) => void, onError: (error: Error) => void): Unsubscribe
  /** Calls onData once everything has loaded, and again after each change on any device. */
  watchUserData(uid: string, onData: (data: UserData) => void, onError: (error: Error) => void): Unsubscribe
  updateProfile(uid: string, patch: Partial<Pick<Profile, 'name' | 'share'>>): Promise<void>
  /** Null removes the picture. Admins may remove the picture of anyone. */
  setPhoto(uid: string, photo: string | null): Promise<void>
  updateSettings(uid: string, patch: Partial<Settings>): Promise<void>
  /** Saves the workout together with the week and start weights that go with it. */
  saveWorkout(uid: string, workout: Workout, patch: Partial<Pick<Settings, 'week' | 'startWeights'>>): Promise<void>
  /** Saves several workouts at once, with the week and start weights that go with them. */
  saveWorkouts(uid: string, workouts: Workout[], patch: Partial<Pick<Settings, 'week' | 'startWeights'>>): Promise<void>
  /** Deletes the workout, takes it out of the week and stops sharing it. Logs stay. */
  deleteWorkout(uid: string, workoutId: string, week: Settings['week']): Promise<void>
  /** Creates or replaces the log of log.date. */
  saveLog(uid: string, log: WorkoutLog): Promise<void>
  deleteLog(uid: string, date: DateKey): Promise<void>
  /** Creates or replaces an exercise the user made. */
  saveOwnExercise(uid: string, exercise: OwnExercise): Promise<void>
  /** Creates or replaces the measurement of measurement.date. */
  saveMeasurement(uid: string, measurement: Measurement): Promise<void>
  deleteMeasurement(uid: string, date: DateKey): Promise<void>

  /** Makes a link for the workout as it is now. Sharing it again updates the copy behind the same link. */
  shareWorkout(profile: Profile, workout: Workout): Promise<SharedWorkout>
  stopSharing(uid: string, workoutId: string): Promise<void>
  /** What this person shares now. */
  loadMyShares(uid: string): Promise<SharedWorkout[]>
  /** Also works for visitors without an account. Null when the link does not exist or no longer works. */
  loadShared(id: string): Promise<SharedWorkout | null>

  watchFriendships(uid: string, onData: (friendships: Friendship[]) => void, onError: (error: Error) => void): Unsubscribe
  /** Accepts straight away when that person already sent a request. */
  requestFriend(uid: string, username: string): Promise<void>
  acceptFriend(uid: string, friendshipId: string): Promise<void>
  /** Declines a request, withdraws one, or ends a friendship. */
  removeFriend(uid: string, friendshipId: string): Promise<void>
  /** Logs of an accepted friend, oldest first. Null when that friend does not share. */
  loadFriendLogs(friendUid: string): Promise<WorkoutLog[] | null>

  // For admins only. The database rules refuse everyone else.
  /** Everyone, newest first. */
  loadPeople(): Promise<Person[]>
  renamePerson(person: Profile, name: string, username: string): Promise<void>
  setBlocked(uid: string, blocked: boolean, adminUid: string): Promise<void>
}

export const DEFAULT_SETTINGS: Settings = { theme: 'midnight', week: Array<string | null>(7).fill(null), startWeights: {}, notes: {}, rests: {}, steps: {}, goals: {} }

/** Shared workouts come from other people, so everything the rules cannot check is checked here. */
export function cleanItems(items: unknown): WorkoutItem[] {
  if (!Array.isArray(items)) return []
  const count = (n: unknown, max: number) => (typeof n === 'number' && Number.isInteger(n) && n >= 1 ? Math.min(n, max) : 1)
  const seen = new Set<string>()
  return (items as (Partial<WorkoutItem> | null)[]).flatMap((item) => {
    const id = item?.exerciseId
    if (typeof id !== 'string' || !id || seen.has(id)) return []
    seen.add(id)
    return [{ exerciseId: id, sets: count(item!.sets, 20), reps: count(item!.reps, 999), ...(item!.withNext === true && { withNext: true as const }) }]
  })
}

/** Longest picture that the rules accept, in characters. */
export const MAX_PHOTO = 40_000
export const USERNAME = /^[a-z0-9_]{3,20}$/
export const cleanUsername = (s: string) => s.trim().replace(/^@/, '').toLowerCase()
