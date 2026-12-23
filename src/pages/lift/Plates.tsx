import { useState } from 'react'
import { kg } from '../../lib/format'
import { BARS, plateList, platesFor } from './plateMath'
import { recall, remember } from './remember'
import css from './Plates.module.css'

/** Which plates to put on each side of the bar. */
export function Plates({ weight }: { weight: number }) {
  const [bar, setBar] = useState(() => recall('bar', 20, (v) => BARS.includes(v as number)))
  const loading = platesFor(weight, bar)
  const chooseBar = (value: number) => { setBar(value); remember('bar', value) }
  return (
    <div className={css.plates}>
      <Drawing side={loading?.side ?? []} />
      <div className={css.text}>
        {loading && loading.total !== weight && <p className="muted small">Nearest possible: {kg(loading.total)}{'\u00a0'}kg</p>}
        <p>
          {!loading ? 'Lighter than the bar'
            : loading.side.length ? <>Each side: <b className="num">{plateList(loading.side)}{'\u00a0'}kg</b></>
            : 'Just the bar'}
        </p>
        <select aria-label="Weight of the bar" value={bar} onChange={(e) => chooseBar(Number(e.target.value))}>
          {BARS.map((b) => <option key={b} value={b}>{b} kg bar</option>)}
        </select>
      </div>
    </div>
  )
}

const HEIGHT: Record<number, number> = { 25: 64, 20: 58, 15: 51, 10: 44, 5: 36, 2.5: 29, 1.25: 23 }
const widthOf = (plate: number) => 9 + 6.5 * kg(plate).length

/** One end of the bar seen from the side, with the heaviest plate against the collar. */
function Drawing({ side }: { side: number[] }) {
  let x = 18
  const plates = side.map((plate) => {
    const at = x
    x += widthOf(plate) + 2
    return { plate, at }
  })
  const width = x + 10
  return (
    <svg viewBox={`0 0 ${width} 66`} width={width} aria-hidden="true">
      <rect className={css.bar} y={30} width={14} height={6} />
      <rect className={css.bar} x={16} y={28} width={width - 16} height={10} rx={2} />
      <rect className={css.bar} x={11} y={23} width={5} height={20} rx={2} />
      {plates.map(({ plate, at }) => (
        <g key={at}>
          <rect className={css.plate} x={at + 0.75} y={33 - HEIGHT[plate]! / 2} width={widthOf(plate) - 1.5} height={HEIGHT[plate]} rx={4} />
          <text x={at + widthOf(plate) / 2} y={38}>{kg(plate)}</text>
        </g>
      ))}
    </svg>
  )
}
