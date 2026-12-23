import { useCallback, useState } from 'react'
import { UserError } from '../data/backend'

/**
 * Runs something that saves or loads, and keeps track of it: `const save = useAction()`, then
 * `save.run(() => backend.saveLog(...))`. Show `save.error` in a <p className="error" role="alert">.
 * run() gives true when it worked.
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (e) {
      if (!(e instanceof UserError)) console.error(e)
      setError(e instanceof UserError ? e.message : 'That did not work. Check your connection and try again.')
      return false
    } finally {
      setBusy(false)
    }
  }, [])
  return { run, busy, error, setError }
}
