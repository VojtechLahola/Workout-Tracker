import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import { plural } from '../../lib/format'
import { startFromTemplate, TEMPLATES } from './templates'
import css from './ReadyMade.module.css'

/** Ready-made workouts. Choosing one opens the Build page filled in, nothing is saved yet. */
export const ReadyMade = () => (
  <ul className={css.list}>
    {TEMPLATES.map((t) => (
      <li key={t.name}>
        <Link className={css.tile} to="/build" state={{ start: startFromTemplate(t) }}>
          <Picture id={t.items[0]!.exerciseId} />
          <span className={css.text}>
            <b>{t.name}</b>
            <span>{t.about}</span>
            <span>{plural(t.items.length, 'exercise')}</span>
          </span>
          <Icon name="right" />
        </Link>
      </li>
    ))}
  </ul>
)
