import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Picture } from '../../components/Picture'
import styles from './Progress.module.css'

/** One choice in a list: picture, name with a line below it, and a short fact on the right. */
export function PickRow({ to, picture, name, detail, value, note }: {
  to: string; picture?: string | undefined; name: string; detail: string; value: string; note?: ReactNode
}) {
  return (
    <li>
      <Link className={styles.pick} to={to}>
        {picture ? <Picture id={picture} /> : <span className="picture" />}
        <span className={styles.name}><b>{name}</b><span className="muted">{detail}</span></span>
        <span className={styles.value}><b>{value}</b>{note}</span>
        <Icon name="right" />
      </Link>
    </li>
  )
}

export function Back({ to, children }: { to: string; children: string }) {
  return <Link className={`link ${styles.back}`} to={to}><Icon name="left" />{children}</Link>
}
