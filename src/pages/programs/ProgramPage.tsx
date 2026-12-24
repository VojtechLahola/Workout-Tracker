import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Back } from '../../components/Back'
import { Picture } from '../../components/Picture'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { WEEKDAYS } from '../../lib/dates'
import { plural, setsLabel } from '../../lib/format'
import build from '../Build.module.css'
import dialogCss from '../workouts/ShareDialog.module.css'
import type { Program } from './plans'
import css from './Programs.module.css'
import { asksWeights, daysProblem, hasDaysInARow, minutesFor, programTime, startProgram } from './start'

const list = new Intl.ListFormat('en-GB')

/** One program: all of its workouts, and what to fill in before it starts. */
export function ProgramPage({ program }: { program: Program }) {
  const { uid, backend, catalog, plan, settings, workouts, workout } = useApp()
  const navigate = useNavigate()
  const [days, setDays] = useState(program.days)
  /** Start weights as typed, only for the ones that were changed. */
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [weightsOpen, setWeightsOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const { run, busy, error, setError } = useAction()
  const panel = useRef<HTMLDivElement>(null)

  const asked = asksWeights(program, catalog, (id) => plan.history(id).length > 0)
  const problem = daysProblem(program, days)
  const planned = [...new Set(settings.week)].flatMap((id) => workout(id ?? undefined)?.name ?? [])

  const toggleDay = (day: number) => { setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort()); setError(null) }

  const prepare = () => startProgram({ program, days, workouts, settings, asked, weights, catalog, now: Date.now() })
  const check = () => {
    if (problem) return setError(problem)
    const result = prepare()
    if (typeof result === 'string') { setWeightsOpen(true); return setError(result) }
    setError(null)
    if (planned.length) setAsking(true)
    else void start()
  }
  async function start() {
    const result = prepare()
    if (typeof result === 'string') return setError(result)
    const { workouts: saved, week, startWeights } = result
    if (await run(() => backend.saveWorkouts(uid, saved, { week, startWeights }))) void navigate('/schedule')
  }

  return (
    <>
      <div className="head">
        <Back to="/programs">Programs</Back>
        <h1>{program.name}</h1>
        <p>{program.about}. {plural(program.workouts.length, 'workout')} a week, {programTime(program, catalog)} each.</p>
        <p className="muted">{program.forWho}</p>
      </div>
      <div className="two">
        <div className={css.workouts}>
          {program.workouts.map((w, i) => (
            <section key={w.name}>
              <div className={css.title}>
                <h2>{w.name}</h2>
                <p className="muted">{!problem && `${WEEKDAYS[days[i]!]}, `}about {minutesFor(w.items, catalog)} minutes</p>
              </div>
              <ul className={`rows ${css.exercises}`}>
                {w.items.map((item) => {
                  const exercise = catalog.get(item.exerciseId)
                  return (
                    <li key={item.exerciseId}>
                      <Picture id={item.exerciseId} />
                      <span className={css.text}>
                        <b>{exercise?.name ?? 'Unknown exercise'}</b>
                        <span className="muted num">{setsLabel(item.sets, item.reps, exercise?.unit)}{item.withNext && ', superset with the next'}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          <div className={build.bar}>
            <b className="grow">{plural(program.workouts.length, 'workout')} a week</b>
            <button className="primary" onClick={() => { panel.current?.scrollIntoView(); panel.current?.focus({ preventScroll: true }) }}>Choose your days</button>
          </div>
        </div>

        <div className={`card ${build.panel} ${css.panel}`} ref={panel} tabIndex={-1} role="group" aria-label="Start this program">
          <div className={`stack ${build.scroller}`}>
            <div role="group" aria-labelledby="days">
              <h2 id="days">Your days</h2>
              <div className={build.days}>
                {WEEKDAYS.map((day, i) => <button key={day} aria-label={day} aria-pressed={days.includes(i)} onClick={() => toggleDay(i)}>{day.slice(0, 3)}</button>)}
              </div>
              <p role="status" className={problem ? css.problem : undefined}>{problem}</p>
              {!problem && (
                <ul className={css.week}>
                  {program.workouts.map((w, i) => <li key={w.name} className="kv"><span className="muted">{WEEKDAYS[days[i]!]}</span><b>{w.name}</b></li>)}
                </ul>
              )}
              {!problem && program.restBetween && hasDaysInARow(days) && <p className="muted small">These workouts train your whole body, so a rest day between them is better.</p>}
            </div>

            {asked.length > 0 ? (
              <details open={weightsOpen} onToggle={(e) => setWeightsOpen(e.currentTarget.open)}>
                <summary>Start weights, if you know them</summary>
                <p className="muted small">Fill in what you can lift for every set without struggling. Leave the rest empty and choose the weight on the day itself.</p>
                <ul className={css.weights}>
                  {asked.map((id) => (
                    <li key={id}>
                      <label>
                        <span className="grow">{catalog.get(id)?.name}</span>
                        <input className="num" inputMode="decimal" autoComplete="off" maxLength={7} aria-label={`Start weight for ${catalog.get(id)?.name} in kg`}
                          value={weights[id] ?? String(settings.startWeights[id] ?? '')} onChange={(e) => { setWeights({ ...weights, [id]: e.target.value }); setError(null) }} />
                        <span className="muted">kg</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            ) : <p className="muted small">{program.workouts.some((w) => w.items.some((i) => catalog.get(i.exerciseId)?.weighted)) ? 'You lifted all of these before, so your weights go on from there.' : 'You need no weights. When the reps get easy, do a few more.'}</p>}
          </div>
          <div className={build.actions}>
            {planned.length > 0 && <p className="small">Your week now has {list.format(planned)}. This program takes {planned.length === 1 ? 'its' : 'their'} place. {planned.length === 1 ? 'It stays' : 'They stay'} in your workouts.</p>}
            {error && !asking && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={busy} aria-haspopup={planned.length ? 'dialog' : undefined} onClick={check}>Start this program</button>
          </div>
        </div>
      </div>
      {asking && <Replace planned={planned} busy={busy} error={error} onYes={() => void start()} onClose={() => setAsking(false)} />}
    </>
  )
}

function Replace({ planned, busy, error, onYes, onClose }: { planned: string[]; busy: boolean; error: string | null; onYes: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  return (
    <dialog ref={dialog} className={dialogCss.dialog} aria-labelledby="replace" onClose={onClose}>
      <div className={dialogCss.content}>
        <h2 id="replace">Replace your weekly plan?</h2>
        <p>From now on your week has only the workouts of this program. <b>{list.format(planned)}</b> {planned.length === 1 ? 'is' : 'are'} not planned on any day any more, but {planned.length === 1 ? 'stays' : 'stay'} in your workouts. Your progress stays too.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className={dialogCss.buttons}>
          <button className="primary" disabled={busy} onClick={onYes}>Replace and start</button>
          <button className="secondary" onClick={() => dialog.current?.close()}>Keep my plan</button>
        </div>
      </div>
    </dialog>
  )
}
