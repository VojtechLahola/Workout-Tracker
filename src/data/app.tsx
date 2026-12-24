import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Access, DateKey, Exercise, Session, Workout, WorkoutLog } from '../types'
import { loadCatalog } from '../lib/catalog'
import { todayKey } from '../lib/dates'
import { buildPlan, type Plan } from '../lib/progression'
import type { Backend, UserData } from './backend'
import { firebaseConfig } from './config'
import { createLocalBackend } from './local'

async function openBackend(): Promise<Backend> {
  const emulator = import.meta.env.VITE_EMULATOR === '1'
  const config = emulator ? { apiKey: 'demo', authDomain: 'localhost', projectId: 'demo-nextload', appId: 'demo' } : firebaseConfig
  // Loaded on demand, so the browser-only version does not download Firebase.
  // VITE_LOCAL=1 works without an account and keeps test data out of the real project.
  const local = import.meta.env.VITE_LOCAL === '1'
  return config && !local ? (await import('./firebase')).createFirebaseBackend(config, { emulator }) : createLocalBackend()
}
let backendOnce: Promise<Backend> | undefined

type Boot = { status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; backend: Backend; session: Session | null }
const BootContext = createContext<Boot>({ status: 'loading' })

/** Opens the backend and follows who is logged in. */
export function BackendProvider({ children }: { children: ReactNode }) {
  const [boot, setBoot] = useState<Boot>({ status: 'loading' })
  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    backendOnce ??= openBackend()
    backendOnce.then(
      (backend) => { if (!gone) stop = backend.watchSession((session) => setBoot({ status: 'ready', backend, session })) },
      (error: Error) => { backendOnce = undefined; if (!gone) setBoot({ status: 'error', error }) },
    )
    return () => { gone = true; stop?.() }
  }, [])
  return <BootContext value={boot}>{children}</BootContext>
}
export const useBoot = () => useContext(BootContext)
export function useBackend(): Backend {
  const boot = useBoot()
  if (boot.status !== 'ready') throw new Error('The backend is not ready')
  return boot.backend
}

export interface AppData extends UserData {
  admin: boolean
  uid: string
  email: string
  backend: Backend
  /** The user's own exercises first, then popular ones, then A to Z. Steps the user changed are already in here. */
  exercises: Exercise[]
  /** Also has own exercises that are hidden. */
  catalog: ReadonlyMap<string, Exercise>
  today: DateKey
  plan: Plan
  workout(id: string | undefined): Workout | undefined
  logFor(date: DateKey): WorkoutLog | undefined
}
const AppContext = createContext<AppData | null>(null)

/** Data of the logged-in user, ready to use. Only inside pages that need a login. */
export function useApp(): AppData {
  const app = useContext(AppContext)
  if (!app) throw new Error('useApp needs a logged-in user')
  return app
}

/** The date, updated at midnight and when the tab is opened again. */
function useToday() {
  const [today, setToday] = useState(() => todayKey())
  useEffect(() => {
    const check = () => setToday(todayKey())
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [])
  return today
}

export function AppProvider({ backend, session, loading, failed, blocked, children }: {
  backend: Backend
  session: Session
  loading: ReactNode
  failed: (error: Error) => ReactNode
  /** Shown to people an admin has blocked. */
  blocked: ReactNode
  children: ReactNode
}) {
  const { uid, email } = session
  const [data, setData] = useState<UserData | null>(null)
  const [access, setAccess] = useState<Access | null>(null)
  const [repdb, setRepdb] = useState<Exercise[] | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const today = useToday()

  useEffect(() => backend.watchUserData(uid, setData, setError), [backend, uid])
  useEffect(() => backend.watchAccess(uid, setAccess, setError), [backend, uid])
  useEffect(() => { loadCatalog().then(setRepdb, setError) }, [])

  const ownExercises = data?.ownExercises
  const steps = data?.settings.steps
  const all = useMemo(() => {
    const own = (ownExercises ?? []).map(({ createdAt: _, hidden: __, ...e }): Exercise => ({ ...e, poses: 1, own: true }))
    return [...own, ...(repdb ?? [])].map((e) => (steps?.[e.id] ? { ...e, step: steps[e.id]! } : e))
  }, [repdb, ownExercises, steps])
  const catalog = useMemo(() => new Map(all.map((e) => [e.id, e])), [all])
  const exercises = useMemo(() => {
    const hidden = new Set(ownExercises?.filter((e) => e.hidden).map((e) => e.id))
    return all.filter((e) => !hidden.has(e.id))
  }, [all, ownExercises])
  const app = useMemo<AppData | null>(() => {
    if (!data || !repdb || !access) return null
    return {
      ...data, admin: access.admin, uid, email, backend, exercises, catalog, today,
      plan: buildPlan({ workouts: data.workouts, settings: data.settings, logs: data.logs, catalog, today }),
      workout: (id) => data.workouts.find((w) => w.id === id),
      logFor: (date) => data.logs.find((l) => l.date === date),
    }
  }, [data, access, repdb, exercises, catalog, uid, email, backend, today])

  if (access?.blocked) return blocked
  if (error && !app) return failed(error)
  return app ? <AppContext value={app}>{children}</AppContext> : loading
}
