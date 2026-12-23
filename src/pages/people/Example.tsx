import { Picture } from '../../components/Picture'
import styles from './Example.module.css'

const LIFTS = [
  { id: 'bench-press', name: 'Bench press', sets: '4 sets of 6 reps', weight: '82.5' },
  { id: 'ohp', name: 'Overhead press', sets: '3 sets of 8 reps', weight: '42.5' },
  { id: 'incline-db-press', name: 'Incline dumbbell press', sets: '3 sets of 10 reps', weight: '28' },
]

/** Shows what the site does to people who have no account yet. */
export function Example() {
  return (
    <figure className={styles.example}>
      <figcaption className="muted">A workout in Nextload</figcaption>
      <div className={`card ${styles.day}`}>
        <h2>Push day</h2>
        <ul>
          {LIFTS.map(({ id, name, sets, weight }) => (
            <li key={id}>
              <Picture id={id} />
              <span><b>{name}</b><span className="muted">{sets}</span></span>
              <b className={`num ${styles.weight}`}>{weight} <span>kg</span></b>
            </li>
          ))}
        </ul>
        <p className={styles.rule}>Do every rep in three workouts in a row, and the weight goes up.</p>
      </div>
    </figure>
  )
}
