import { Link } from 'react-router'
import { Picture } from '../../components/Picture'
import css from './FirstSteps.module.css'

const PICTURES = ['squat', 'bench-press', 'db-goblet-squat', 'push-up']

/** What the schedule shows to someone without workouts. */
export function FirstSteps() {
  return (
    <section className={`card ${css.start}`}>
      <div className="head">
        <h2>Get your first plan in about a minute</h2>
        <p className="muted">Say what you train with and which days you have. You get workouts that fit, and your schedule shows what to lift each day.</p>
      </div>
      <div className={css.pictures}>{PICTURES.map((id) => <Picture key={id} id={id} />)}</div>
      <div className={css.buttons}>
        <Link className="primary" to="/welcome">Set up my plan</Link>
        <Link className="secondary" to="/build">Build my own</Link>
      </div>
    </section>
  )
}
