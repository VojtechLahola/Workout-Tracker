import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { REST_LENGTHS, clock, type useRest } from './rest'
import css from './RestLengths.module.css'

/** How long to rest: for one exercise that has a rest of its own, or else for all of them on this device. */
export function RestLengths({ rest, exerciseId }: { rest: ReturnType<typeof useRest>; exerciseId?: string }) {
  const { settings, backend, uid } = useApp()
  const save = useAction()
  const own = exerciseId === undefined ? undefined : settings.rests[exerciseId]
  const length = own ?? rest.length
  const lengths = REST_LENGTHS.includes(length) ? REST_LENGTHS : [length, ...REST_LENGTHS]
  const choose = (seconds: number) => {
    if (own === undefined || exerciseId === undefined) return rest.choose(seconds)
    void save.run(() => backend.updateSettings(uid, { rests: { ...settings.rests, [exerciseId]: seconds } }))
  }
  const useUsual = () => {
    const { [exerciseId!]: _gone, ...rests } = settings.rests
    void save.run(() => backend.updateSettings(uid, { rests }))
  }
  return (
    <section className="card">
      <h2 id="rest-title">Rest between sets</h2>
      <div className={css.lengths} role="group" aria-labelledby="rest-title">
        {lengths.map((s) => <button key={s} className="chip num" aria-pressed={length === s} onClick={() => choose(s)}>{s ? clock(s) : 'Off'}</button>)}
      </div>
      <p className="muted small">{own !== undefined ? 'Only for this exercise.' : length ? 'The countdown starts when you tick off a set.' : 'No countdown after a set.'}</p>
      {own !== undefined && <button className="link" onClick={useUsual}>Use {rest.length ? `the usual ${clock(rest.length)}` : 'no rest, like the others'}</button>}
      {save.error && <p className="error" role="alert">{save.error}</p>}
    </section>
  )
}
