import { useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { useApp } from '../../data/app'
import { WEEKDAYS, weekdayIndex } from '../../lib/dates'
import { setsLabel } from '../../lib/format'
import { TEMPLATES, type Template } from '../workouts/templates'
import { existing, hasNoRest, planned, swap, toWorkout, type Answers, type DayPlan, type Equipment } from './plan'
import css from './Welcome.module.css'

const list = new Intl.ListFormat('en-GB')
export const dayNames = (days: readonly number[]) => list.format(days.map((i) => WEEKDAYS[i]!))

function Title({ title, children }: { title: string; children: string }) {
  return <div className="head"><h1 tabIndex={-1}>{title}</h1><p className="muted">{children}</p></div>
}

export function HowStep() {
  return (
    <>
      <Title title="Get your plan in about a minute">Three questions, then you know what to lift and when. This is how Nextload works:</Title>
      <ol className={`card ${css.how}`}>
        <li><Picture id="bench-press" /><div><h2>You pick exercises</h2><p className="muted">Or take a ready-made workout. The guide picks one for you.</p></div></li>
        <li><b className="num">40 <small>kg</small></b><div><h2>It tells you the weight</h2><p className="muted">Every workout shows how much to lift, for each exercise.</p></div></li>
        <li><span className={css.mark}><Icon name="check" /></span><div><h2>You tick off your sets</h2><p className="muted">The whole workout is on one screen, with a rest timer after each set.</p></div></li>
        <li><b className={`num ${css.up}`}>42.5 <small>kg</small></b><div><h2>The weight goes up</h2><p className="muted">After three workouts in a row with every set and rep done.</p></div></li>
      </ol>
    </>
  )
}

const EQUIPMENT: { id: Equipment; name: string; about: string; picture: string }[] = [
  { id: 'gym', name: 'A gym', about: 'Barbells, dumbbells and machines', picture: 'squat' },
  { id: 'dumbbells', name: 'Dumbbells at home', about: 'No bench needed', picture: 'db-goblet-squat' },
  { id: 'none', name: 'No equipment', about: 'Only your body weight', picture: 'push-up' },
]

export function EquipmentStep({ chosen, onChoose }: { chosen: Equipment | null; onChoose: (equipment: Equipment) => void }) {
  return (
    <>
      <Title title="What do you train with?">Your workouts only use what you have.</Title>
      <div className={css.options} role="group" aria-label="What you train with">
        {EQUIPMENT.map(({ id, name, about, picture }) => (
          <button key={id} className={css.option} aria-pressed={chosen === id} onClick={() => onChoose(id)}>
            <Picture id={picture} />
            <span className="grow"><b>{name}</b><span className="muted">{about}</span></span>
            <Tick on={chosen === id} />
          </button>
        ))}
      </div>
    </>
  )
}

const Tick = ({ on }: { on: boolean }) => <span className={css.tick}>{on && <Icon name="check" />}</span>

export function DaysStep({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  const { settings, workout, today } = useApp()
  const now = weekdayIndex(today)
  const taken = days.filter((i) => workout(settings.week[i] ?? undefined))
  return (
    <>
      <Title title="Which days can you train?">Two or three days with rest in between are enough to start. The plan repeats every week.</Title>
      <div className={css.options} role="group" aria-label="Days you can train">
        {WEEKDAYS.map((name, i) => {
          const on = days.includes(i)
          const other = workout(settings.week[i] ?? undefined)
          return (
            <button key={name} className={`${css.option} ${css.weekday}`} aria-pressed={on} onClick={() => onChange(on ? days.filter((d) => d !== i) : [...days, i].sort())}>
              <span className="grow"><b>{name}</b>{i === now && <span className="muted">Today</span>}{other && <span className="muted">Now {other.name}</span>}</span>
              <Tick on={on} />
            </button>
          )
        })}
      </div>
      {taken.length > 0 && <p role="status">You already train on {dayNames(taken)}. The new plan replaces the workout on {taken.length === 1 ? 'that day' : 'those days'}. Your old workouts are not deleted.</p>}
    </>
  )
}

export function PlanStep({ answers, onChange }: { answers: Answers; onChange: (plan: DayPlan) => void }) {
  const { plan } = answers
  const cards = planned(plan)
  const others = TEMPLATES.filter((t) => !plan.includes(t.name))
  return (
    <>
      <Title title="Your plan">Nothing is saved yet. You can change every exercise later.</Title>
      {hasNoRest(plan) && <p>Some of these days follow each other and train the same muscles. If you can, go back and leave a rest day in between.</p>}
      {/* The key is a day and not the name, so a card stays in place when its workout is swapped. */}
      {cards.map((p) => <PlanCard key={p.days[0]} {...p} answers={answers} others={others} onSwap={(to) => onChange(swap(plan, p.template.name, to))} />)}
    </>
  )
}

function PlanCard({ template, days, answers, others, onSwap }: { template: Template; days: number[]; answers: Answers; others: Template[]; onSwap: (to: string) => void }) {
  const { catalog, settings, workouts, workout } = useApp()
  const [swapping, setSwapping] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const { id, name } = toWorkout(template, answers, workouts)
  const own = existing(template, workouts)
  const choose = (to: string) => {
    onSwap(to)
    setSwapping(false)
    title.current?.focus()
  }
  return (
    <section className={`card ${css.plan}`}>
      <div className="row">
        <div className="grow">
          <p className="accent">{days.length === 7 ? 'Every day' : dayNames(days)}</p>
          <h2 ref={title} tabIndex={-1}>{name}</h2>
          <p className="muted">{template.about}</p>
        </div>
        <button className="secondary" aria-expanded={swapping} aria-label={swapping ? `Keep ${name}` : `Swap ${name}`} onClick={() => setSwapping(!swapping)}>{swapping ? 'Keep' : 'Swap'}</button>
      </div>
      {own && own.id !== answers.ids[template.name] && <p className="muted">You already have this workout. It gets {days.length === 1 ? 'this day' : 'these days'} and is not added twice.</p>}
      {days.map((i) => {
        const other = workout(settings.week[i] ?? undefined)
        return other && other.id !== id && <p key={i}>This replaces {other.name} on {WEEKDAYS[i]}.</p>
      })}
      {swapping ? (
        <div className={css.options} role="group" aria-label={`Workouts to use instead of ${name}`}>
          {others.map((t) => (
            <button key={t.name} className={css.option} onClick={() => choose(t.name)}>
              <Picture id={t.items[0]!.exerciseId} />
              <span className="grow"><b>{t.name}</b><span className="muted">{t.about}</span></span>
            </button>
          ))}
        </div>
      ) : (
        <ul className={css.exercises}>
          {template.items.map((i) => {
            const exercise = catalog.get(i.exerciseId)
            return <li key={i.exerciseId}><Picture id={i.exerciseId} /><b>{exercise?.name ?? 'Unknown exercise'}</b><span className="muted">{setsLabel(i.sets, i.reps, exercise?.unit)}</span></li>
          })}
        </ul>
      )}
    </section>
  )
}

export function WeightsStep({ ids, weights, onChange }: { ids: string[]; weights: Record<string, string>; onChange: (id: string, text: string) => void }) {
  const { catalog, settings } = useApp()
  return (
    <>
      <Title title="How much can you lift now?">Fill in a weight you can lift for every set without struggling. Your plan starts there.</Title>
      <p><b>Don't know yet?</b> That is fine. Leave it empty and set the weight on the day of the workout.</p>
      <ul className={`rows ${css.weights}`}>
        {ids.map((id) => (
          <li key={id}>
            <label>
              <Picture id={id} />
              <b className="grow">{catalog.get(id)!.name}</b>
              <input id={`weight-${id}`} className="num" inputMode="decimal" autoComplete="off" maxLength={7} aria-label={`Start weight for ${catalog.get(id)!.name} in kg`}
                value={weights[id] ?? String(settings.startWeights[id] ?? '')} onChange={(e) => onChange(id, e.target.value)} />
              <span className="muted">kg</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
