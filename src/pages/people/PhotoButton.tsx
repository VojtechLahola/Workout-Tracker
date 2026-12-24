import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useAction } from '../../components/useAction'
import { useApp } from '../../data/app'
import { MAX_ZOOM, draw, fit, openPicture, toPhoto, type Crop } from './photo'
import css from './PhotoButton.module.css'

/** Adds, changes and removes your own profile picture. */
export function PhotoButton() {
  const { backend, profile, uid } = useApp()
  const { run, busy, error } = useAction()
  const input = useRef<HTMLInputElement>(null)
  const [picture, setPicture] = useState<ImageBitmap | null>(null)

  const choose = (file: File | undefined) => {
    // Emptied, so that choosing the same file again is noticed.
    input.current!.value = ''
    if (file) void run(async () => setPicture(await openPicture(file)))
  }
  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Profile picture file" onChange={(e) => choose(e.target.files?.[0])} />
      <div className={css.links}>
        <button className="link" disabled={busy} onClick={() => input.current!.click()}>{profile.photo ? 'Change picture' : 'Add a picture'}</button>
        {profile.photo && <button className={`link ${css.quiet}`} disabled={busy} onClick={() => void run(() => backend.setPhoto(uid, null))}>Remove picture</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {picture && <CropDialog picture={picture} onClose={() => setPicture(null)} />}
    </>
  )
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }

function CropDialog({ picture, onClose }: { picture: ImageBitmap; onClose: () => void }) {
  const { backend, uid } = useApp()
  const { run, busy, error } = useAction()
  const [crop, setCrop] = useState<Crop>({ x: 0.5, y: 0.5, zoom: 1 })
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Where the pointer was. */
  const last = useRef({ x: 0, y: 0 })
  const titleId = useId()
  const { width, height } = picture

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  useEffect(() => { if (canvas.current) draw(canvas.current, picture, crop) }, [picture, crop])

  /** Moves the picture by a part of the circle: 1 is its whole width. */
  const move = (right: number, down: number) => setCrop((c) => {
    const size = Math.min(width, height) / c.zoom
    return fit(width, height, { ...c, x: c.x - (right * size) / width, y: c.y - (down * size) / height })
  })
  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const { clientWidth } = e.currentTarget
    move((e.clientX - last.current.x) / clientWidth, (e.clientY - last.current.y) / clientWidth)
    last.current = { x: e.clientX, y: e.clientY }
  }
  const press = (e: KeyboardEvent) => {
    const by = ARROWS[e.key]
    if (!by) return
    e.preventDefault()
    move(by[0] * 0.05, by[1] * 0.05)
  }
  const save = async () => { if (await run(async () => backend.setPhoto(uid, toPhoto(picture, crop)))) dialog.current?.close() }

  return (
    <dialog ref={dialog} className={css.dialog} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Your picture</h2>
      <p className="muted">Drag the picture to move it. Other people on Nextload can see it.</p>
      <canvas ref={canvas} className={css.crop} width={480} height={480} tabIndex={0} role="img" aria-label="Preview. Use the arrow keys to move the picture."
        onPointerDown={(e) => { last.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={drag} onKeyDown={press} />
      <label className={css.zoom}>
        Zoom
        <input type="range" min={1} max={MAX_ZOOM} step={0.05} value={crop.zoom} onChange={(e) => { const zoom = Number(e.target.value); setCrop((c) => fit(width, height, { ...c, zoom })) }} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary grow" disabled={busy} onClick={() => void save()}>Save picture</button>
        <button className="secondary" onClick={() => dialog.current?.close()}>Cancel</button>
      </div>
    </dialog>
  )
}
