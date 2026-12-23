const PATHS = {
  left: 'm15 18-6-6 6-6', right: 'm9 18 6-6-6-6', up: 'm6 15 6-6 6 6', down: 'm6 9 6 6 6-6',
  check: 'm5 13 4 4L19 7', close: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  schedule: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7', workouts: 'M3 10v4M6.5 7v10M17.5 7v10M21 10v4M6.5 12h11',
  progress: 'M4 19h16M5 15l4.5-4.5 3.5 3L20 6.5', friends: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.1.8 3.5 2.8 3.5 5.5',
  profile: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c0-4 3.3-6.5 7.5-6.5s7.5 2.5 7.5 6.5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4 4', brand: 'M4 19h5v-5h5V9h5V4',
}

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
