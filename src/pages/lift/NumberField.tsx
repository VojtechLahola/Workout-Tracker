import { useState, type Ref } from 'react'
import { Icon } from '../../components/Icon'
import css from './NumberField.module.css'

/** Puts the keyboard away and shows the saved value again. A tap on a button does not do that by itself on an iPhone. */
export const stopTyping = () => { if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur() }

interface Props {
  label: string
  /** Null: nothing chosen yet. */
  value: number | null
  onType: (value: number) => void
  /** Called when someone starts to type, to remember how it was. */
  onStart?: () => void
  /** Escape was pressed. */
  onUndo?: () => void
  /** Commas and dots, up to 2 digits after them. */
  decimal?: boolean
  /** Smaller numbers are not saved. */
  min?: number
  /** An empty field means 0, shown as this. */
  zero?: string
  /** As wide as what is in it. */
  snug?: boolean
  className?: string
  ref?: Ref<HTMLInputElement>
}

/** A number to tap and type over. It saves while typing: the page could move under a finger that already taps the next button. */
export function NumberField({ label, value, onType, onStart, onUndo, decimal, min = 0, zero, snug, className = '', ref }: Props) {
  // What is being typed. Null: show the saved value.
  const [text, setText] = useState<string | null>(null)
  const saved = value === null || (value === 0 && zero) ? '' : String(value)
  const shown = text ?? saved
  const type = (next: string) => {
    if (!(decimal ? /^\d{0,3}([.,]\d{0,2})?$/ : /^\d{0,3}$/).test(next)) return
    setText(next)
    const number = Number(next.replace(',', '.'))
    if ((next !== '' || zero) && !Number.isNaN(number) && number >= min && number !== value) onType(number)
  }
  return (
    <input ref={ref} className={`num ${css.field} ${className}`} aria-label={label} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" enterKeyHint="done" placeholder={zero ?? '0'}
      style={snug ? { width: `${Math.max(2, shown.length - (/[.,]/.test(shown) ? 0.5 : 0))}ch` } : undefined}
      value={shown}
      onFocus={(e) => { onStart?.(); e.target.select() }}
      // Until something is typed, a tap marks everything, so typing always replaces the old number.
      onClick={(e) => { if (text === null) e.currentTarget.select() }}
      onChange={(e) => type(e.target.value)}
      onBlur={() => setText(null)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { onUndo?.(); e.currentTarget.blur() } }} />
  )
}

/** A minus and a plus button. */
export function Stepper({ what, down, up, onStep, className = '' }: { what: string; down: boolean; up: boolean; onStep: (by: -1 | 1) => void; className?: string }) {
  const step = (by: -1 | 1) => { stopTyping(); onStep(by) }
  return (
    <div className={`${css.stepper} ${className}`}>
      <button className="square" aria-label={`Lower the ${what}`} disabled={!down} onClick={() => step(-1)}><Icon name="minus" /></button>
      <button className="square" aria-label={`Raise the ${what}`} disabled={!up} onClick={() => step(1)}><Icon name="plus" /></button>
    </div>
  )
}
