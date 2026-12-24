import { useApp } from '../../data/app'
import { muscleWeek } from './muscleWeek'
import styles from './Cards.module.css'

/** Finished and planned sets of this week for each muscle, next to last week. The numbers stand beside the bars. */
export function MuscleCard() {
  const { logs, plan, catalog, today } = useApp()
  const rows = muscleWeek(logs, plan, catalog, today)
  const most = Math.max(10, ...rows.map((r) => Math.max(r.done + r.toCome, r.lastWeek)))
  const width = (sets: number) => ({ width: `${(sets / most) * 100}%` })
  return (
    <section className="card">
      <h2>This week by muscle</h2>
      <p className={`muted ${styles.text}`}>Sets for each muscle.</p>
      {rows.length ? (
        <>
          <ul className={styles.legend} aria-hidden="true">
            <li><i className={styles.done} />Done</li>
            <li><i className={styles.toCome} />Still planned</li>
            <li><i className={styles.last} />Last week</li>
          </ul>
          <ul className={styles.muscles}>
            {rows.map(({ muscle, done, toCome, lastWeek }) => (
              <li key={muscle}>
                <p><b>{muscle}</b><span className="num"><b>{done}</b> done<span className="muted">{toCome > 0 && `, ${toCome} planned`}, {lastWeek} last week</span></span></p>
                {done + toCome > 0 && (
                  <div className={styles.bar} aria-hidden="true">
                    {done > 0 && <i className={styles.done} style={width(done)} />}
                    {toCome > 0 && <i className={styles.toCome} style={width(toCome)} />}
                  </div>
                )}
                {lastWeek > 0 && <div className={`${styles.bar} ${styles.before}`} aria-hidden="true"><i className={styles.last} style={width(lastWeek)} /></div>}
              </li>
            ))}
          </ul>
          <p className={`muted ${styles.text}`}>Many people aim for about 10 sets a week or more. Every exercise counts for its main muscle only, so helping muscles do more than you see here.</p>
        </>
      ) : <p className={`muted ${styles.text}`}>Nothing done or planned this week.</p>}
    </section>
  )
}
