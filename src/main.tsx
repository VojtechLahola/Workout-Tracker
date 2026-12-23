import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyTheme, rememberedTheme } from './lib/theme'
import './styles/base.css'

applyTheme(rememberedTheme())
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
