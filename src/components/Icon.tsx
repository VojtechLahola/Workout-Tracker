const PATHS = { left: 'm15 18-6-6 6-6', right: 'm9 18 6-6-6-6', check: 'm5 13 4 4L19 7' }

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
