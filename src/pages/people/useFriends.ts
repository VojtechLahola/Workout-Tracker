import { useEffect, useState } from 'react'
import { useApp } from '../../data/app'
import type { Friendship, WorkoutLog } from '../../types'

/** Friends and requests of the user. Null while they load. */
export function useFriendships() {
  const { backend, uid } = useApp()
  const [friendships, setFriendships] = useState<Friendship[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(
    () => backend.watchFriendships(uid, (list) => { setFriendships(list); setFailed(false) }, () => setFailed(true)),
    [backend, uid],
  )
  return { friendships, failed }
}

/** Logs of one friend: undefined while they load, null when that friend does not share. */
export function useFriendLogs({ uid, share }: { uid: string; share: boolean }) {
  const { backend } = useApp()
  const [logs, setLogs] = useState<WorkoutLog[] | null | undefined>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let gone = false
    setLogs(undefined)
    setFailed(false)
    backend.loadFriendLogs(uid).then(
      (loaded) => { if (!gone) setLogs(loaded) },
      () => { if (!gone) setFailed(true) },
    )
    return () => { gone = true }
    // Loads again when the friend turns sharing on or off.
  }, [backend, uid, share])
  return { logs, failed }
}
