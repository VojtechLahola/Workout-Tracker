import { useState } from 'react'
import { useAction } from '../../components/useAction'
import { useBackend } from '../../data/app'
import { Confirm } from './Confirm'
import { Field } from './Field'

export function DeleteAccount() {
  const backend = useBackend()
  const { run, busy, error, setError } = useAction()
  const [password, setPassword] = useState('')
  const needsPassword = backend.kind !== 'local'
  const remove = () => {
    if (needsPassword && !password) return setError('Enter your password.')
    void run(() => backend.deleteAccount(password))
  }
  return (
    <Confirm label="Delete account" title="Delete your account?" text="Your profile, workouts, history and friends are deleted for good. This cannot be undone."
      busy={busy} error={error} onConfirm={remove}>
      {needsPassword && (
        <Field label="Password" type="password" autoComplete="current-password" autoFocus value={password}
          onChange={(e) => { setPassword(e.target.value); setError(null) }} />
      )}
    </Confirm>
  )
}
