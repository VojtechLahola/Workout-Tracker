import { MAX_PHOTO, UserError } from '../../data/backend'

/** Sides of the saved picture, in pixels. Large enough for the biggest avatar on a sharp screen. */
const SIZE = 224
export const MAX_ZOOM = 4

/** Which square of the picture is used. x and y are its middle, from 0 to 1. */
export interface Crop {
  x: number
  y: number
  zoom: number
}

/** The square in pixels of the original. */
export function square(width: number, height: number, { x, y, zoom }: Crop) {
  const size = Math.min(width, height) / zoom
  return { left: x * width - size / 2, top: y * height - size / 2, size }
}

/** Keeps the square inside the picture. */
export function fit(width: number, height: number, crop: Crop): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom))
  const size = Math.min(width, height) / zoom
  const keep = (middle: number, length: number) => Math.min(1 - size / 2 / length, Math.max(size / 2 / length, middle))
  return { zoom, x: keep(crop.x, width), y: keep(crop.y, height) }
}

export async function openPicture(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file)
  } catch {
    throw new UserError('This file can not be opened as a picture. Try a JPG or PNG.')
  }
}

export function draw(canvas: HTMLCanvasElement, picture: ImageBitmap, crop: Crop) {
  const context = canvas.getContext('2d')!
  const { left, top, size } = square(picture.width, picture.height, crop)
  // See-through parts would turn black in a JPEG.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(picture, left, top, size, size, 0, 0, canvas.width, canvas.height)
}

/** A small JPEG as text. Drawing it again also leaves out the place and camera data of the original. */
export function toPhoto(picture: ImageBitmap, crop: Crop): string {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  draw(canvas, picture, crop)
  for (let quality = 0.85; quality > 0.2; quality -= 0.15) {
    const photo = canvas.toDataURL('image/jpeg', quality)
    if (photo.length <= MAX_PHOTO) return photo
  }
  throw new UserError('This picture could not be made small enough. Try another one.')
}
