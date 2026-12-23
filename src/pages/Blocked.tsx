import { useBackend } from '../data/app'
import { DeleteAccount } from './people/DeleteAccount'

/** All that a blocked person sees. The database rules refuse the rest. */
export default function Blocked() {
  const backend = useBackend()
  return (
    <main className="page">
      <h1>Your account is blocked</h1>
      <p className="muted">An admin of this site blocked it. You can't use Nextload with this account.</p>
      <div><button className="secondary" onClick={() => void backend.logOut()}>Log out</button></div>
      <DeleteAccount />
    </main>
  )
}
