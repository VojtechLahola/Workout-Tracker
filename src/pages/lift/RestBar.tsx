import { useEffect, useRef, useState } from 'react'
import { playSound, useSound } from './sound'
import { clock, secondsLeft, type Rest } from './rest'
import css from './RestBar.module.css'

/** The countdown between sets, in a bar at the bottom of the screen. */
export function RestBar({ rest, onAdd, onClose }: { rest: Rest | null; onAdd: (seconds: number) => void; onClose: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  const left = secondsLeft(rest, now)
  const over = left === 0
  const visible = left !== null
  const sound = useSound()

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
    if (over && counting.current) {
      if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([200, 100, 200])
      if (sound.on) playSound()
    }
    counting.current = visible && !over
  }, [over, visible, sound.on])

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
              {!over && (
                <button className={`square ${css.sound}`} aria-label="Sound at the end of the rest" aria-pressed={sound.on} onClick={sound.toggle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={`M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM${sound.on ? '15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : '16 9.5l5 5M21 9.5l-5 5'}`} />
                  </svg>
                </button>
              )}
              {!over && <button className="secondary" aria-label="Add 30 seconds" onClick={() => onAdd(30)}>+30 s</button>}
              <button className="secondary" onClick={onClose}>{over ? 'Close' : 'Skip'}</button>
            </div>
          </section>
        </>
      )}
    </>
  )
}
