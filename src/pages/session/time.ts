const pad = (n: number) => String(n).padStart(2, '0')

/** "4:05" or "1:02:03". Nothing after 5 hours, because then someone forgot to finish. */
export function runningTime(ms: number): string | undefined {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds > 5 * 3600) return undefined
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return `${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(seconds % 60)}`
}
