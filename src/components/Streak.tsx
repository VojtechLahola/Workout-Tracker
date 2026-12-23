import { useApp } from '../data/app'
import { weekdayIndex } from '../lib/dates'
import { plural } from '../lib/format'
import { streakLabel, streakOf, weekProgress } from '../lib/streak'
import css from './Streak.module.css'

/** The weekly streak on one line: how long it is, the last weeks, and what it needs now. */
export function Streak() {
  const { logs, plan, today } = useApp()
  const { current, longest, countedOn, weeks } = streakOf(logs, today)
  const { done, planned } = weekProgress(plan, logs, today)
  const left = planned - done
  const lastDay = weekdayIndex(today) === 6

  const title = current ? streakLabel(current) : longest ? `Longest streak: ${plural(longest, 'week')}` : 'Weekly streak'
  const text = countedOn ? `This week counts${left ? `, ${plural(left, 'more workout')} planned` : ''}`
    : current ? `Finish one workout ${lastDay ? 'today' : 'by Sunday'} to keep it`
    : longest ? 'Start a new one this week'
    : 'Finish a workout this week to start your streak'
  return (
    <section className={css.streak} aria-label="Weekly streak">
      <p><b>{title}</b><span className="muted">{text}</span></p>
      {longest > 0 && (
        <span className={css.weeks} aria-hidden="true">
          {weeks.map((w) => <i key={w.monday} className={w.counts ? css.counts : ''} />)}
        </span>
      )}
    </section>
  )
}
