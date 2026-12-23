import { useEffect, useRef, useState } from 'react'
import { clock, secondsLeft, type Rest } from './rest'
import css from './RestBar.module.css'

/** The countdown between sets, in a bar at the bottom of the screen. */
export function RestBar({ rest, onAdd, onClose }: { rest: Rest | null; onAdd: (seconds: number) => void; onClose: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  const left = secondsLeft(rest, now)
  const over = left === 0
  const visible = left !== null

  useEffect(() => {
    if (!rest) return
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  }, [rest])

  // Only when the countdown was seen, not when the page is opened after it ended. Browsers allow it after the first tap.
  const counting = useRef(false)
  useEffect(() => {
    if (over && counting.current && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([200, 100, 200])
    counting.current = visible && !over
  }, [over, visible])

  // Changes three times in a rest, so a screen reader does not read every second.
  const spoken = !visible ? '' : over ? 'Rest is over.' : left <= 10 ? '10 seconds of rest left.' : `Rest started, ${clock(rest!.total)}.`
  return (
    <>
      <p className={css.spoken} role="status">{spoken}</p>
      {visible && (
        <>
          <div className={css.space} />
          <section className={`${css.bar} ${over ? css.over : ''}`} aria-label="Rest">
            {!over && <div className={`meter ${css.meter}`}><i style={{ width: `${(left / rest!.total) * 100}%` }} /></div>}
            <div className="row">
              {over ? <strong className="grow">Rest is over</strong> : <p className="grow"><span className="muted">Rest</span> <strong className="num" role="timer">{clock(left)}</strong></p>}
              {!over && <button className="secondary" aria-label="Add 30 seconds" onClick={() => onAdd(30)}>+30 s</button>}
              <button className="secondary" onClick={onClose}>{over ? 'Close' : 'Skip'}</button>
            </div>
          </section>
        </>
      )}
    </>
  )
}
