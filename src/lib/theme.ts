import type { ThemeId } from '../types'

export const THEMES: { id: ThemeId; name: string; colors: { bg: string; ink: string; muted: string; accent: string } }[] = [
  { id: 'midnight', name: 'Midnight', colors: { bg: '#0F1726', ink: '#EEF2F9', muted: '#A3B0C8', accent: '#6BA4FF' } },
  { id: 'graphite', name: 'Graphite', colors: { bg: '#191A1D', ink: '#F1F2F4', muted: '#ADB2BC', accent: '#F0B84A' } },
  { id: 'forest', name: 'Forest', colors: { bg: '#10201C', ink: '#EDF5F2', muted: '#A2BBB3', accent: '#5FD0A0' } },
  { id: 'light', name: 'Light', colors: { bg: '#F5F7FA', ink: '#14213A', muted: '#5A6780', accent: '#2456D6' } },
]

const KEY = 'nextload-theme'

/** Colors the page, and remembers the theme in this browser so the next visit starts in it. */
export function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES.find((t) => t.id === id)!.colors.bg)
  try { localStorage.setItem(KEY, id) } catch { /* storage blocked */ }
}
export function rememberedTheme(): ThemeId {
  try {
    const id = localStorage.getItem(KEY)
    if (THEMES.some((t) => t.id === id)) return id as ThemeId
  } catch { /* storage blocked */ }
  return 'midnight'
}
