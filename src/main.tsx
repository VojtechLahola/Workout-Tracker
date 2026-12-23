import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css' // first, so page styles can override it
import App from './App'
import { applyTheme, rememberedTheme } from './lib/theme'

applyTheme(rememberedTheme())
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
