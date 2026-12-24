import { expect, it, vi } from 'vitest'

it('tells an iPhone or iPad, another phone and a computer apart', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }))
  vi.stubGlobal('addEventListener', () => {})
  const { deviceOf } = await import('./install')
  const device = (userAgent: string, maxTouchPoints = 0) => deviceOf({ userAgent, maxTouchPoints })
  expect(device('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', 5)).toBe('iphone')
  expect(device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('iphone')
  expect(device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('computer')
  expect(device('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5)).toBe('phone')
  expect(device('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('computer')
})
