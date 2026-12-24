import { useEffect, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { Footer } from '../../components/Shell'
import { useApp, useBoot } from '../../data/app'
import { plural, setsLabel } from '../../lib/format'
import type { SharedWorkout } from '../../types'
import { countSupersets } from '../build/order'
import { musclesLabel } from '../workouts/templates'
import { forgetShared, isUpToDate, rememberShared, startFromShared } from './share'
import css from './Shared.module.css'
import { useShared, type Catalog } from './useShared'

/** A workout someone shared by link. Visitors without an account see it too. */
export default function Shared() {
  const { id = '' } = useParams()
  const boot = useBoot()
  const loggedIn = boot.status === 'ready' && !!boot.session
  return loggedIn ? <ForMember key={id} id={id} /> : <ForVisitor key={id} id={id} />
}

function ForMember({ id }: { id: string }) {
  const { catalog } = useApp()
  // They are here now, so the next login starts on the schedule again.
  useEffect(forgetShared, [])
  return <Page id={id} catalog={catalog} home="/workouts" homeName="Go to your workouts">{(shared) => <Copy shared={shared} />}</Page>
}

function ForVisitor({ id }: { id: string }) {
  const remember = () => rememberShared(id)
  return (
    <main className="page">
      <p className={css.brand}><Icon name="brand" />Nextload</p>
      <Page id={id} home="/login" homeName="Go to Nextload">
        {(shared, catalog) => {
          const known = shared.items.some((i) => catalog.has(i.exerciseId))
          return (
            <>
              <h2>{known ? 'Train with this workout' : 'Plan your own workouts'}</h2>
              <p className="muted">Nextload is a workout planner. It tells you the weight to lift each time. {known && 'After you log in, you come back to this workout.'}</p>
              <Link className="primary" to="/signup" onClick={remember}>{known ? 'Create an account to copy it' : 'Create an account'}</Link>
              <Link className="secondary" to="/login" onClick={remember}>Log in</Link>
            </>
          )
        }}
      </Page>
      <Footer />
    </main>
  )
}

/** What someone with an account can do with it. */
function Copy({ shared }: { shared: SharedWorkout }) {
  const { profile, workout, catalog } = useApp()
  const own = shared.owner === profile.uid && workout(shared.workoutId)
  if (own) {
    return (
      <>
        <h2>This is your own workout</h2>
        <p className="muted">
          {isUpToDate(shared, own) ? 'This is what others see when they open your link.' : 'You changed it after you shared it, so others still see this older version. Press Share on your workouts page to update it.'}
        </p>
        <Link className="primary" to={`/build/${own.id}`}>Open your workout</Link>
        <Link className="secondary" to="/workouts">Go to your workouts</Link>
      </>
    )
  }
  const start = startFromShared(shared, catalog)
  if (!start.items.length) return <p className="muted">There is nothing to copy, because Nextload does not know these exercises.</p>
  return (
    <>
      <h2>Use it yourself</h2>
      <p className="muted">Next you choose your days and start weights. It is only added when you save it.</p>
      <Link className="primary" to="/build" state={{ start }}>Copy to my workouts</Link>
    </>
  )
}

function Page({ id, catalog: known, home, homeName, children }: {
  id: string
  /** Left out for visitors. It is loaded then. */
  catalog?: Catalog
  /** Where to go when there is nothing to see here. */
  home: string
  homeName: string
  /** The card with what to do next. */
  children: (shared: SharedWorkout, catalog: Catalog) => ReactNode
}) {
  const { result, retry } = useShared(id, known)
  if (result.status === 'loading') return <p className="muted" role="status">Loading the workout...</p>
  if (result.status === 'gone') {
    return (
      <section className={css.message}>
        <h1>This link does not work any more</h1>
        <p className="muted">The person who shared the workout may have stopped sharing it. Ask them for a new link, and check that you opened all of it.</p>
        <Link className="primary" to={home}>{homeName}</Link>
      </section>
    )
  }
  if (result.status === 'error') {
    return (
      <section className={css.message} role="alert">
        <h1>The workout could not be loaded</h1>
        <p className="muted">Check your connection, then try again.</p>
        <button className="primary" onClick={retry}>Try again</button>
      </section>
    )
  }

  const { shared, catalog } = result
  const { by, name, items } = shared
  const missing = items.filter((i) => !catalog.has(i.exerciseId)).length
  const muscles = musclesLabel(items, catalog)
  const pairs = countSupersets(items)
  return (
    <>
      <div className="head">
        <p><b>{by}</b> shared this workout</p>
        <h1>{name}</h1>
        <p className="muted">{plural(items.length, 'exercise')}{pairs > 0 && `, ${plural(pairs, 'superset')}`}{muscles && `. ${muscles}`}</p>
      </div>
      <div className={`two ${css.columns}`}>
        <section className={`card ${css.action}`}>{children(shared, catalog)}</section>
        <section>
          <h2 className={css.title}>Exercises</h2>
          <ul className={`rows ${css.exercises}`}>
            {items.map((i) => {
              const exercise = catalog.get(i.exerciseId)
              return (
                <li key={i.exerciseId}>
                  {exercise ? <Picture id={exercise.id} /> : <span className="picture" />}
                  <span className={css.text}>
                    <b>{exercise?.name ?? 'Unknown exercise'}</b>
                    {exercise && <span className="muted small">{exercise.muscle}</span>}
                    <span className="num">{setsLabel(i.sets, i.reps, exercise?.unit)}</span>
                    {i.withNext && <span className="small muted">Superset with the next</span>}
                  </span>
                </li>
              )
            })}
          </ul>
          {missing > 0 && <p className={`muted ${css.note}`}>Nextload does not know {plural(missing, 'exercise')} in this workout. {missing === 1 ? 'It is' : 'They are'} left out when you copy it.</p>}
        </section>
      </div>
    </>
  )
}
