import { expect, it } from 'vitest'
import { fit, square } from './photo'

it('takes the middle square, smaller when zoomed in', () => {
  expect(square(400, 200, { x: 0.5, y: 0.5, zoom: 1 })).toEqual({ left: 100, top: 0, size: 200 })
  expect(square(400, 200, { x: 0.5, y: 0.5, zoom: 2 })).toEqual({ left: 150, top: 50, size: 100 })
})
it('keeps the square inside the picture', () => {
  expect(fit(400, 200, { x: 0, y: 0, zoom: 1 })).toEqual({ x: 0.25, y: 0.5, zoom: 1 })
  expect(fit(400, 200, { x: 1, y: 1, zoom: 2 })).toEqual({ x: 0.875, y: 0.75, zoom: 2 })
  expect(fit(200, 200, { x: 0.5, y: 0.5, zoom: 0.5 }).zoom).toBe(1)
})
