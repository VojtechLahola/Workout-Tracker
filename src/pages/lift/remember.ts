/** Small choices kept on this device only. A blocked or broken value never stops the page. */
export function remember(name: string, value: unknown) {
  try { localStorage.setItem(`nextload-${name}`, JSON.stringify(value)) } catch { /* storage blocked */ }
}
/** The remembered value, or the fallback when there is none or it is not usable. */
export function recall<T>(name: string, fallback: T, isValid: (value: unknown) => boolean): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`nextload-${name}`) ?? 'null')
    return isValid(value) ? (value as T) : fallback
  } catch { return fallback }
}
