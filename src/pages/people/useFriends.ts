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

/** What a friend trained: undefined while it loads, null when that friend does not share, 'failed' when it could not be loaded. */
export type FriendLogs = WorkoutLog[] | null | undefined | 'failed'

/** Logs of all friends at once, by uid. */
export function useAllFriendLogs(friends: readonly { uid: string; share: boolean }[]) {
  const { backend } = useApp()
  const [logs, setLogs] = useState<Record<string, FriendLogs>>({})
  // Loads again when a friend is added, or turns sharing on or off.
  const key = friends.map((f) => `${f.uid}:${f.share}`).sort().join()
  useEffect(() => {
    let gone = false
    for (const entry of key ? key.split(',') : []) {
      const uid = entry.split(':')[0]!
      const show = (loaded: FriendLogs) => { if (!gone) setLogs((old) => ({ ...old, [uid]: loaded })) }
      backend.loadFriendLogs(uid).then(show, () => show('failed'))
    }
    return () => { gone = true }
  }, [backend, key])
  return logs
}
