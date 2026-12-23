import { useRef, useState, type Ref } from 'react'
import css from '../Lift.module.css'

/** The large weight, which can also be typed. Saves while typing. Escape, or leaving it empty, brings the old weight back. */
export function WeightInput({ weight, onChange, ref }: { weight: number; onChange: (weight: number) => void; ref: Ref<HTMLInputElement> }) {
  // What is being typed. Null: show the saved weight.
  const [text, setText] = useState<string | null>(null)
  const before = useRef(weight)
  const shown = text ?? (weight ? String(weight) : '')

  // Saving here and not on leaving: the page could move under a finger that is already tapping a set.
  const type = (value: string) => {
    if (!/^\d{0,3}([.,]\d{0,2})?$/.test(value)) return
    setText(value)
    const typed = Number(value.replace(',', '.'))
    if (typed > 0 && typed !== weight) onChange(typed)
  }
  const restore = () => {
    if (before.current !== weight && before.current > 0) onChange(before.current)
    setText(null)
  }
  return (
    <label className={`${css.number} ${shown.length > 4 ? css.long : ''}`}>
      <input ref={ref} aria-label="Weight in kg" inputMode="decimal" autoComplete="off" placeholder="0" style={{ width: `${Math.max(2, shown.length - (/[.,]/.test(shown) ? 0.5 : 0))}ch` }}
        value={shown}
        onFocus={(e) => { before.current = weight; e.target.select() }}
        onChange={(e) => type(e.target.value)}
        onBlur={() => (text === '' ? restore() : setText(null))}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') restore() }} />
      <small>kg</small>
    </label>
  )
}
