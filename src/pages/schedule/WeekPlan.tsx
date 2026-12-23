import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { WEEKDAYS, weekdayIndex } from '../../lib/dates'
import css from './WeekPlan.module.css'

/** One row for each workout with the seven days to turn on and off. A day has one workout, so turning it on moves it. */
export function WeekPlan() {
  const { uid, backend, settings, workouts, workout, today, logFor } = useApp()
  const save = useAction()
  const setDay = (index: number, id: string | null) =>
    save.run(() => backend.updateSettings(uid, { week: settings.week.map((old, i) => (i === index ? id : old)) }))
  const log = logFor(today)
  const now = weekdayIndex(today)
  const rest = WEEKDAYS.filter((_, i) => !workout(settings.week[i] ?? undefined))
  return (
    <section className="card">
      <h2>Plan your week</h2>
      <p className="muted">Choose the days for each workout. It repeats every week.</p>
      <ul className={css.plan}>
        {workouts.map((w) => (
          <li key={w.id} role="group" aria-label={w.name}>
            <b>{w.name}</b>
            <div className={css.days}>
              {WEEKDAYS.map((name, i) => {
                const on = settings.week[i] === w.id
                const other = on ? undefined : workout(settings.week[i] ?? undefined)
                return (
                  <button key={name} className={other ? css.taken : ''} aria-pressed={on} title={other ? `${name}: now ${other.name}` : name}
                    aria-label={other ? `${name}, now ${other.name}` : name} onClick={() => setDay(i, on ? null : w.id)}>
                    {name.slice(0, 3)}
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ul>
      <p className={`muted ${css.note}`}>{rest.length === 7 ? 'No days chosen yet.' : rest.length ? `Rest: ${rest.join(', ')}.` : 'No rest days.'}</p>
      {log && settings.week[now] !== log.workoutId && (
        <p className="muted">Today stays {log.name}, because you already chose or started it. The plan for {WEEKDAYS[now]} counts from next week.</p>
      )}
      {save.error && <p className="error" role="alert">{save.error}</p>}
    </section>
  )
}
