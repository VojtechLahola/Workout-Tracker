import { Link, useParams } from 'react-router'
import { Back } from '../../components/Back'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { PROGRAMS, type Program } from './plans'
import css from './Programs.module.css'
import { ProgramPage } from './ProgramPage'
import { programTime } from './start'

export default function Programs() {
  const { id } = useParams()
  if (!id) return <Choose />
  const program = PROGRAMS.find((p) => p.id === id)
  if (program) return <ProgramPage key={id} program={program} />
  return (
    <div className="head">
      <Back to="/programs">Programs</Back>
      <h1>Program not found</h1>
      <p className="muted">Choose another one from the list.</p>
    </div>
  )
}

const Choose = () => (
  <>
    <div className="head">
      <Back to="/workouts">Your workouts</Back>
      <h1>Programs</h1>
      <p className="muted">A whole training week, ready to start. You choose the days, and you can change every workout later.</p>
    </div>
    <Section title="At the gym" programs={PROGRAMS.filter((p) => p.where === 'gym')} />
    <Section title="At home" programs={PROGRAMS.filter((p) => p.where === 'home')} />
  </>
)

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function Section({ title, programs }: { title: string; programs: Program[] }) {
  const { catalog } = useApp()
  return (
    <section>
      <h2>{title}</h2>
      <ul className={css.list}>
        {programs.map((p) => (
          <li key={p.id}>
            <Link className={css.tile} to={`/programs/${p.id}`}>
              <Picture id={p.picture} />
              <span className={css.text}>
                <b>{p.name}</b>
                <span>{capital(programTime(p, catalog))} each time</span>
                <span className="muted">{p.forWho}</span>
              </span>
              <Icon name="right" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
