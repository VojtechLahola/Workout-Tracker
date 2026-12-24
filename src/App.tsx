import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { Shell } from './components/Shell'
import { AppProvider, BackendProvider, useApp, useBoot } from './data/app'
import { KeepPictures } from './pwa/KeepPictures'
import { applyTheme } from './lib/theme'
import Admin from './pages/Admin'
import Blocked from './pages/Blocked'
import Body from './pages/body/Body'
import Build from './pages/Build'
import Friend from './pages/Friend'
import Friends from './pages/Friends'
import Lift from './pages/Lift'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Programs from './pages/programs/Programs'
import Progress from './pages/progress/Progress'
import ProgressExercise from './pages/progress/ProgressExercise'
import Records from './pages/progress/Records'
import ProgressWorkout, { ProgressOther } from './pages/progress/ProgressWorkout'
import Schedule from './pages/Schedule'
import { rememberedShared } from './pages/shared/share'
import Shared from './pages/shared/Shared'
import Welcome from './pages/welcome/Welcome'
import Session from './pages/session/Session'
import Workouts from './pages/Workouts'

const Loading = () => <div className="centered"><p className="muted" role="status">Loading...</p></div>
const Failed = () => (
  <div className="centered" role="alert">
    <h1>Nextload could not start</h1>
    <p className="muted">Check your connection, then try again.</p>
    <button className="primary" onClick={() => location.reload()}>Try again</button>
  </div>
)

function Theme() {
  const { theme } = useApp().settings
  useEffect(() => applyTheme(theme), [theme])
  return null
}

/** The first page after logging in: the shared workout someone came for, or else the schedule. */
function Start() {
  const id = rememberedShared()
  return <Navigate to={id ? `/shared/${encodeURIComponent(id)}` : '/schedule'} replace />
}

function Site() {
  const boot = useBoot()
  if (boot.status === 'loading') return <Loading />
  if (boot.status === 'error') return <Failed />
  if (!boot.session) {
    return (
      <Routes>
        <Route path="/login" element={<Login key="login" mode="login" />} />
        <Route path="/signup" element={<Login key="signup" mode="signup" />} />
        <Route path="/shared/:id" element={<Shared />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  return (
    <AppProvider key={boot.session.uid} backend={boot.backend} session={boot.session} loading={<Loading />} failed={() => <Failed />}
      blocked={<Blocked />}>
      <Theme />
      <KeepPictures />
      <Routes>
        <Route element={<Shell />}>
          <Route path="/schedule/:date?" element={<Schedule />} />
          <Route path="/workout/:date" element={<Session />} />
          <Route path="/lift/:date/:exerciseId" element={<Lift />} />
          <Route path="/workouts" element={<Workouts />} />
          <Route path="/programs/:id?" element={<Programs />} />
          <Route path="/build/:workoutId?" element={<Build />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/progress/records" element={<Records />} />
          <Route path="/progress/other" element={<ProgressOther />} />
          <Route path="/progress/workout/:workoutId" element={<ProgressWorkout />} />
          <Route path="/progress/workout/:workoutId/:exerciseId" element={<ProgressExercise />} />
          <Route path="/progress/:exerciseId" element={<ProgressExercise />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/friends/:uid" element={<Friend />} />
          <Route path="/body" element={<Body />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/shared/:id" element={<Shared />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<Start />} />
        </Route>
      </Routes>
    </AppProvider>
  )
}

export default function App() {
  return <BackendProvider><HashRouter><Site /></HashRouter></BackendProvider>
}
