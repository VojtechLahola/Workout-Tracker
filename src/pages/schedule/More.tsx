import type { ReactNode } from 'react'
import css from './More.module.css'

/** A quiet section that opens when its title is chosen. */
export function More({ title, className = '', onOpen, children }: { title: string; className?: string; onOpen?: () => void; children: ReactNode }) {
  return (
    <details className={`${css.more} ${className}`} onToggle={(e) => { if (e.currentTarget.open) onOpen?.() }}>
      <summary>{title}</summary>
      {children}
    </details>
  )
}
