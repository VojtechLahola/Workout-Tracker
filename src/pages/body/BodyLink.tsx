import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { useApp } from '../../data/app'
import { relativeDate } from '../../lib/dates'
import { kg } from '../../lib/format'
import { dayText, pointsOf } from './measures'
import styles from './Body.module.css'

/** The way from Progress to the body page, with the latest body weight. */
export function BodyLink() {
  const { measurements, today } = useApp()
  const last = pointsOf(measurements, 'weight').at(-1)
  const recent = last && ['today', 'yesterday'].find((word) => word === relativeDate(last.date, today))
  return (
    <ul className="rows">
      <li>
        <Link className={styles.link} to="/body">
          <span>
            <b>Body weight and measurements</b>
            <span className="muted">{last ? `Last weighed ${recent ?? `on ${dayText(last.date, today)}`}` : 'Only you can see them'}</span>
          </span>
          <span className={styles.latest}>
            {last && <b className="num">{kg(last.value)} kg</b>}
            <Icon name="right" />
          </span>
        </Link>
      </li>
    </ul>
  )
}
