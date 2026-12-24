/** A calendar day as "YYYY-MM-DD" in the user's own time zone. */
export type DateKey = string

export type Muscle = 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' | 'Full body'

/** One exercise from the RepDB catalog (public/exercises/catalog.json). */
export interface Exercise {
  id: string
  name: string
  muscle: Muscle
  equipment: string
  /** False for exercises done with body weight or bands. They may still get extra weight. */
  weighted: boolean
  unit: 'reps' | 'seconds'
  /** One increase in kg. */
  step: number
  poses: 1 | 2
}

export interface ExerciseDetails {
  instructions: string[]
  tips: string[]
}

export interface WorkoutItem {
  exerciseId: string
  sets: number
  /** Reps per set, or seconds when the exercise is a hold. */
  reps: number
}

export interface Workout {
  id: string
  name: string
  items: WorkoutItem[]
  createdAt: number
}

/** Workout id (or null for rest) for each day, Monday first. Always 7 long. */
export type Week = (string | null)[]

export interface LoggedSet {
  reps: number
  done: boolean
}

export interface LoggedExercise {
  /** Weight used in kg. 0 means body weight only. */
  weight: number
  /** Reps the plan asked for in each set. */
  target: number
  sets: LoggedSet[]
}

/** What happened on one day. The plan for the day is copied in, so later edits do not change history. */
export interface WorkoutLog {
  date: DateKey
  workoutId: string
  name: string
  items: WorkoutItem[]
  entries: Record<string, LoggedExercise>
}

/** Body measurements in cm that can be kept, next to the body weight. */
export type BodyPart = 'waist' | 'chest' | 'hips' | 'arm' | 'thigh'

/** What someone measured on one day. Only the owner can see it. Parts that were not measured are absent. */
export interface Measurement extends Partial<Record<BodyPart, number>> {
  date: DateKey
  /** Body weight in kg. */
  weight?: number
}

/** A copy of a workout that anyone with its link can open. Later edits of the workout do not change it. */
export interface SharedWorkout {
  id: string
  workoutId: string
  owner: string
  /** Name of the owner. */
  by: string
  name: string
  items: WorkoutItem[]
  createdAt: number
}

export type ThemeId = 'midnight' | 'graphite' | 'forest' | 'light'

/** Private settings, readable by their owner only. */
export interface Settings {
  theme: ThemeId
  week: Week
  /** First weight in kg for an exercise, chosen when it is added to a workout. */
  startWeights: Record<string, number>
}

/** The part of an account that other signed-in people can look up by username. */
export interface Profile {
  uid: string
  name: string
  /** Lowercase letters, digits and underscores, 3 to 20 long, unique. */
  username: string
  /** Small square picture as a data: URL. Absent when there is none. */
  photo?: string
  /** Friends may read this person's logs. */
  share: boolean
  createdAt: number
}

export interface Friendship {
  id: string
  /** The other person. */
  profile: Profile
  status: 'accepted' | 'incoming' | 'outgoing'
}

/** What someone may do on the site. */
export interface Access {
  admin: boolean
  blocked: boolean
}

/** A person as admins see them. */
export interface Person extends Profile {
  blocked: boolean
}

export interface Session {
  uid: string
  email: string
}
