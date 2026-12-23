import { useEffect, useState } from 'react'
import { useBackend } from '../../data/app'
import { loadCatalog } from '../../lib/catalog'
import type { Exercise, SharedWorkout } from '../../types'

export type Catalog = ReadonlyMap<string, Exercise>
type Result = { status: 'loading' } | { status: 'gone' } | { status: 'error' } | { status: 'ready'; shared: SharedWorkout; catalog: Catalog }

/** Loads the shared workout, and the exercises too when they are not there yet (for visitors without an account). */
export function useShared(id: string, known?: Catalog) {
  const backend = useBackend()
  const [result, setResult] = useState<Result>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const hasCatalog = !!known
  useEffect(() => {
    let left = false
    const show = (next: Result) => { if (!left) setResult(next) }
    Promise.all([backend.loadShared(id), hasCatalog ? [] : loadCatalog()]).then(
      ([shared, exercises]) => show(shared ? { status: 'ready', shared, catalog: new Map(exercises.map((e) => [e.id, e])) } : { status: 'gone' }),
      () => show({ status: 'error' }),
    )
    return () => { left = true }
  }, [backend, id, hasCatalog, attempt])

  const retry = () => { setResult({ status: 'loading' }); setAttempt((n) => n + 1) }
  return { result: result.status === 'ready' && known ? { ...result, catalog: known } : result, retry }
}
