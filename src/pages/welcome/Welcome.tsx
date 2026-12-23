import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { parseWeight } from '../build/draft'
import { Done } from './Done'
import { choosePlan, newAnswers, planned, readAnswers, saveSteps, storeAnswers, suggestDays, type Answers } from './plan'
import { DaysStep, EquipmentStep, HowStep, PlanStep, WeightsStep } from './steps'
import css from './Welcome.module.css'

/** `from`: the page that opened the guide. `next`: this step was reached with the Next button. */
interface Visit { from?: string; next?: boolean }

/** The guide to a first plan. It only adds to what someone already has. The step is in the address, so the back button of the browser works. */
export default function Welcome() {
  const app = useApp()
  const { uid, backend, settings, workouts, catalog } = app
  const key = `nextload-guide-${uid}`
  const [answers, setAnswers] = useState(() => readAnswers(key) ?? newAnswers(suggestDays(settings.week, workouts)))
  const { run, busy, error, setError } = useAction()
  const navigate = useNavigate()
  const visit = (useLocation().state ?? {}) as Visit
  const [params] = useSearchParams()
  const { equipment, days, plan, saved } = answers

  // Exercises that were lifted before go on from there, so they need no start weight.
  const toWeigh = [...new Set(planned(plan).flatMap((p) => p.template.items.map((i) => i.exerciseId)))]
    .filter((id) => catalog.get(id)?.weighted && !app.plan.history(id).length)
  const steps = ['how', 'equipment', 'days', 'plan', ...(toWeigh.length || !equipment ? ['weights'] : [])]
  // Never further than the first question without an answer.
  const last = !equipment ? 1 : !days.length ? 2 : steps.length - 1
  const at = Math.min(last, Math.max(0, steps.indexOf(params.get('step') ?? 'how')))
  const step = steps[at]!

  useEffect(() => storeAnswers(key, answers), [key, answers])
  // Leaving after saving ends this guide. The next visit starts a new one.
  const finished = useRef(false)
  useEffect(() => { finished.current = saved }, [saved])
  useEffect(() => () => { if (finished.current) storeAnswers(key, null) }, [key])

  // A new step starts at its title, also for screen readers.
  const top = useRef<HTMLDivElement>(null)
  const shown = saved ? 'done' : step
  const before = useRef(shown)
  useEffect(() => {
    if (before.current === shown) return
    before.current = shown
    setError(null)
    window.scrollTo(0, 0)
    top.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [shown, setError])

  const change = (patch: Partial<Answers>) => {
    setAnswers((a) => {
      const next = { ...a, ...patch }
      return 'equipment' in patch || 'days' in patch ? { ...next, plan: choosePlan(next.equipment, next.days) } : next
    })
    setError(null)
  }

  const leave = () => void navigate(visit.from ?? '/schedule')
  const back = () => {
    if (!at) leave()
    else if (visit.next) void navigate(-1)
    else void navigate(`?step=${steps[at - 1]}`, { replace: true, state: { from: visit.from } })
  }

  async function save() {
    const weights: Record<string, number | undefined> = {}
    for (const id of toWeigh) {
      const weight = parseWeight(answers.weights[id] ?? String(settings.startWeights[id] ?? ''))
      if (weight === null) {
        document.getElementById(`weight-${id}`)?.focus()
        return setError(`Check the weight of ${catalog.get(id)!.name}. Use a number in kg, for example 42.5.`)
      }
      weights[id] = weight
    }
    const todo = saveSteps(answers, workouts, settings, weights)
    const worked = await run(async () => {
      for (const { workout, week, startWeights } of todo) await backend.saveWorkout(uid, workout, { week, startWeights })
    })
    if (worked) setAnswers((a) => ({ ...a, saved: true }))
  }
  const next = () => {
    if (step === 'equipment' && !equipment) return setError('Choose one to go on.')
    if (step === 'days' && !days.length) return setError('Choose at least one day.')
    if (at === steps.length - 1) return void save()
    void navigate(`?step=${steps[at + 1]}`, { state: { from: visit.from, next: true } })
  }

  if (saved) return <div ref={top} className={css.guide}><Done answers={answers} /></div>
  return (
    <div ref={top} className={css.guide}>
      <div>
        <div className="row">
          <p className="grow muted">Step {at + 1} of {steps.length}</p>
          <button className="link" disabled={busy} onClick={leave}>Skip guide</button>
        </div>
        <div className="meter" aria-hidden="true"><i style={{ width: `${((at + 1) / steps.length) * 100}%` }} /></div>
      </div>
      {step === 'how' && <HowStep />}
      {step === 'equipment' && <EquipmentStep chosen={equipment} onChoose={(e) => { if (e !== equipment) change({ equipment: e }) }} />}
      {step === 'days' && <DaysStep days={days} onChange={(d) => change({ days: d })} />}
      {step === 'plan' && <PlanStep answers={answers} onChange={(p) => change({ plan: p })} />}
      {step === 'weights' && <WeightsStep ids={toWeigh} weights={answers.weights} onChange={(id, text) => change({ weights: { ...answers.weights, [id]: text } })} />}
      <div className={css.actions}>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="secondary" disabled={busy} onClick={back}>Back</button>
          <button className="primary grow" disabled={busy} onClick={next}>
            {at < steps.length - 1 ? 'Next' : busy ? 'Saving...' : 'Save my plan'}
          </button>
        </div>
      </div>
    </div>
  )
}
