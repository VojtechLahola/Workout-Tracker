import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../../components/Icon'
import css from './Tools.module.css'

/**
 * A window over the page, open for as long as it is shown. It hangs on the page itself and not in the list of exercises,
 * because a browser closes a dialog that is moved.
 */
export function Dialog({ title, onClose, onBack, tall = false, children }: {
  title: string
  onClose: () => void
  /** There is something to go back to. Escape then goes there, and a tap next to the window does nothing, so typed text is safe. */
  onBack?: (() => void) | undefined
  /** Keeps one height, for lists that get shorter while searching. */
  tall?: boolean
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  useEffect(() => {
    dialog.current?.scrollTo(0, 0)
    // A field that wants to be typed in keeps the focus.
    if (!dialog.current?.querySelector('textarea:focus')) heading.current?.focus()
  }, [title])
  return createPortal(
    <dialog ref={dialog} className={`${css.dialog} ${tall ? css.tall : ''}`} aria-labelledby={id}
      onClose={onClose}
      onCancel={(e) => { if (onBack && e.target === dialog.current) { e.preventDefault(); onBack() } }}
      onClick={(e) => { if (e.target === dialog.current && !onBack) dialog.current.close() }}>
      <div className={css.content}>
        <div className={css.top}>
          {onBack && <button className="square" aria-label="Back" onClick={onBack}><Icon name="left" /></button>}
          <h2 ref={heading} id={id} tabIndex={-1} className="grow">{title}</h2>
          <button className="square" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </dialog>, document.body)
}
