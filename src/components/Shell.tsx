import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Icon } from './Icon'

const TABS = [['schedule', 'Schedule'], ['workouts', 'Workouts'], ['progress', 'Progress'], ['friends', 'Friends'], ['profile', 'Profile']] as const
/** Pages without a tab of their own light up the tab they belong to. */
const PARENT: Record<string, string> = { workout: 'schedule', lift: 'schedule', programs: 'workouts', build: 'workouts', shared: 'workouts', body: 'progress', welcome: 'schedule', admin: 'profile' }

/** Top bar, page and footer for everyone who is logged in. */
export function Shell() {
  const { pathname } = useLocation()
  const page = pathname.split('/')[1] ?? ''
  const tab = PARENT[page] ?? page
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    // Choosing another day keeps your place on the page.
    if (!pathname.startsWith('/schedule/')) window.scrollTo(0, 0)
  }, [pathname])
  return (
    <>
      <header className="nav">
        <div>
          <Link className="brand" to="/schedule"><Icon name="brand" />Nextload</Link>
          <nav aria-label="Main">{TABS.map(([to, name]) => <Link key={to} to={`/${to}`} aria-current={to === tab ? 'page' : undefined}><Icon name={to} />{name}</Link>)}</nav>
        </div>
      </header>
      <main className="page">
        <Outlet />
        <Footer />
      </main>
    </>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      Exercise data by <a href="https://repdb.co">RepDB (repdb.co)</a>
    </footer>
  )
}
