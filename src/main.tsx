import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css' // first, so page styles can override it
import App from './App'
import { Offline } from './components/Offline'
import { applyTheme, rememberedTheme } from './lib/theme'
import './pwa/install' // listens for the offer to install
import { UpdateBar } from './pwa/UpdateBar'
import { startWorker } from './pwa/worker'

applyTheme(rememberedTheme())
startWorker()
createRoot(document.getElementById('root')!).render(<StrictMode><UpdateBar /><Offline /><App /></StrictMode>)
