import { useState } from 'react'
import { recall, remember } from './remember'

/** Seconds of rest to choose from. 0 is off. */
export const REST_LENGTHS = [60, 90, 120, 180, 0]
/** "Rest is over" goes away by itself after this many seconds. */
const FORGET_AFTER = 300

/** A running rest. The end is a moment in time, so it stays right when the phone sleeps or the page is loaded again. */
export interface Rest {
  end: number
  /** Whole length in seconds. */
  total: number
}

/** Whole seconds left, 0 when the rest is over, null when there is nothing to show. */
export function secondsLeft(rest: Rest | null, now: number): number | null {
  if (!rest) return null
  const left = Math.ceil((rest.end - now) / 1000)
  return left <= -FORGET_AFTER ? null : Math.min(rest.total, Math.max(0, left))
}
/** "1:30" */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const isRest = (v: unknown) => typeof v === 'object' && v !== null && Number.isFinite((v as Rest).end) && Number.isFinite((v as Rest).total)

/** The rest between sets, and how long this person likes it to be. Both are remembered on this device. */
export function useRest() {
  const [length, setLength] = useState(() => recall('rest-length', 120, (v) => REST_LENGTHS.includes(v as number)))
  const [rest, setRest] = useState(() => recall<Rest | null>('rest', null, isRest))
  const keep = (value: Rest | null) => { setRest(value); remember('rest', value) }
  return {
    length, rest,
    /** Some exercises have a rest of their own. 0 is no rest. */
    start: (seconds: number = length) => keep(seconds ? { end: Date.now() + seconds * 1000, total: seconds } : null),
    stop: () => keep(null),
    add: (seconds: number) => { if (rest) keep({ end: rest.end + seconds * 1000, total: rest.total + seconds }) },
    /** A rest that is running gets the new length too, counted from when it started. */
    choose: (seconds: number) => {
      setLength(seconds)
      remember('rest-length', seconds)
      if (!seconds) keep(null)
      else if (rest && secondsLeft(rest, Date.now())) keep({ end: rest.end + (seconds - rest.total) * 1000, total: seconds })
    },
  }
}
