import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { UserError } from '../../data/backend'
import type { SharedWorkout, Workout } from '../../types'
import { isOwn } from '../build/ownExercise'
import { isUpToDate, shareable, shareUrl } from '../shared/share'
import css from './ShareDialog.module.css'

/** Makes, shows and removes the link of a workout. */
export function ShareDialog({ workout, onClose }: { workout: Workout; onClose: () => void }) {
  const { uid, profile, backend, catalog } = useApp()
  const { run, busy, error } = useAction()
  /** Undefined until we know, null when it is not shared. */
  const [shared, setShared] = useState<SharedWorkout | null>()
  const [message, setMessage] = useState('')
  const [stopping, setStopping] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const link = useRef<HTMLParagraphElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    heading.current?.focus()
  }, [])

  const load = useCallback(() => run(async () => {
    // Without a connection the answer could be out of date.
    if (!navigator.onLine) throw new UserError('No connection. Check your internet and try again.')
    setShared((await backend.loadMyShares(uid)).find((s) => s.workoutId === workout.id) ?? null)
  }), [run, backend, uid, workout.id])
  useEffect(() => { void load() }, [load])

  const act = (action: () => Promise<void>) => { setMessage(''); void run(action) }
  const share = (done: string) => act(async () => {
    setShared(await backend.shareWorkout(profile, shareable(workout)))
    setMessage(done)
    heading.current?.focus()
  })
  const stop = () => act(async () => {
    await backend.stopSharing(uid, workout.id)
    setShared(null)
    setStopping(false)
    setMessage('Not shared any more. The old link does not work now.')
    heading.current?.focus()
  })

  const url = shared ? shareUrl(location, shared.id) : ''
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied.')
    } catch {
      if (link.current) getSelection()?.selectAllChildren(link.current)
      setMessage('Your browser did not allow copying. The link is selected, so you can copy it yourself.')
    }
  }
  const send = async () => {
    try {
      await navigator.share({ title: workout.name, url })
    } catch (e) {
      // Closing the share sheet is not a problem.
      if ((e as Error).name !== 'AbortError') setMessage('Sharing did not open. Copy the link instead.')
    }
  }

  const own = workout.items.filter((i) => isOwn(i.exerciseId)).map((i) => catalog.get(i.exerciseId)?.name ?? 'an exercise of your own')
  const empty = own.length === workout.items.length
  const outdated = !!shared && !empty && !isUpToDate(shared, workout)
  return (
    <dialog ref={dialog} className={css.dialog} aria-labelledby={titleId} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className={css.content}>
        <div className={css.top}>
          <h2 ref={heading} id={titleId} tabIndex={-1} className="grow">Share {workout.name}</h2>
          <button className="square" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </div>

        {shared === undefined && (error
          ? <button className="secondary" onClick={() => void load()}>Try again</button>
          : <p className="muted" role="status">Loading...</p>)}

        {shared === null && (empty ? (
          <>
            <p>{own.length ? "This workout only has exercises you made yourself. Others can't open those, so there is nothing to share. Add at least one from the list first." : 'This workout has no exercises yet. Add at least one before you share it.'}</p>
            <Link className="primary" to={`/build/${workout.id}`}>Add exercises</Link>
          </>
        ) : (
          <>
            <p>Make a link, and anyone who has it can copy this workout.</p>
            {own.length > 0 && <LeftOut names={own} />}
            <About name={profile.name} />
            <button className="primary" disabled={busy} onClick={() => share('Your link is ready.')}>Make a link</button>
          </>
        ))}

        {shared && (
          <>
            {!empty && (outdated
              ? <p>You changed this workout after you shared it. <b>Others still see the older version.</b></p>
              : <p>This workout is shared. Anyone who has the link can copy it.</p>)}
            {empty
              ? <p>{own.length ? "This workout now only has exercises you made yourself. Others can't open those" : 'This workout has no exercises now'}, so the link can't be updated. <b>Others still see the older version.</b></p>
              : own.length > 0 && <LeftOut names={own} />}
            <p ref={link} className={css.link}>{url}</p>
            {outdated && <button className="primary" disabled={busy} onClick={() => share('Updated. The same link now shows your changes.')}>Update the shared workout</button>}
            <div className={css.buttons}>
              <button className={outdated ? 'secondary' : 'primary'} onClick={() => void copy()}>Copy link</button>
              {'share' in navigator && <button className="secondary" onClick={() => void send()}>Send to someone</button>}
            </div>
          </>
        )}

        {/* Always there, so that screen readers read out what changes in it. */}
        <p role="status" className={css.status}>{message}</p>
        {error && <p className="error" role="alert">{error}</p>}

        {shared && (
          <>
            <About name={shared.by} />
            {stopping ? (
              <div className={css.stop}>
                <p><b>Stop sharing?</b> The link stops working for everyone. Copies that people already saved stay theirs.</p>
                <div className={css.buttons}>
                  <button className="secondary" disabled={busy} onClick={stop}>Yes, stop sharing</button>
                  <button className="secondary" autoFocus onClick={() => setStopping(false)}>Keep sharing</button>
                </div>
              </div>
            ) : (
              <div className={css.more}>
                <Link className="link" to={`/shared/${shared.id}`}>See what others see</Link>
                <button className={`link ${css.quiet}`} onClick={() => { setMessage(''); setStopping(true) }}>Stop sharing</button>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

const list = new Intl.ListFormat('en-GB')
const LeftOut = ({ names }: { names: string[] }) => (
  <p><b>{list.format(names)}</b> {names.length === 1 ? 'is' : 'are'} not in the shared copy, because others can't open exercises you made yourself.</p>
)

const About = ({ name }: { name: string }) => (
  <ul className={`muted ${css.about}`}>
    <li>Others see the workout's name, its exercises, sets and reps, and your name ({name}). They never see your weights.</li>
    <li>The link shows the workout as it was when you shared it. If you change the workout, share it again to update the link.</li>
  </ul>
)
