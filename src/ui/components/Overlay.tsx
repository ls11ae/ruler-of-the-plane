import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { Button } from './Button'
import styles from './Overlay.module.css'

interface OverlayProps {
  title: ReactNode
  children: ReactNode
  /** Buttons at the bottom right. */
  actions?: ReactNode
  /** Closing by Escape, the × button or a click on the backdrop; omit for overlays that must be answered. */
  onClose?: () => void
  className?: string
  /** "alertdialog" for a question that needs an answer, such as removing a leaderboard entry. */
  role?: 'dialog' | 'alertdialog'
}

/** The open overlays, the latest last: Escape closes only the latest (one may open over another). */
const openOverlays: object[] = []

/** A modal paper card over a dimmed screen. The first button (or the card) gets the focus. */
export function Overlay({ title, children, actions, onClose, className, role = 'dialog' }: OverlayProps) {
  const t = useT()
  const titleId = useId()
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = card.current
    const first = el?.querySelector<HTMLElement>('[data-autofocus]') ?? el
    first?.focus({ preventScroll: true })
  }, [])

  const [token] = useState(() => ({}))
  useEffect(() => {
    openOverlays.push(token)
    return () => {
      openOverlays.splice(openOverlays.indexOf(token), 1)
    }
  }, [token])

  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openOverlays.at(-1) === token) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, token])

  return (
    <div
      className={styles.backdrop}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div
        ref={card}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={[styles.card, className].filter(Boolean).join(' ')}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {onClose && (
          <Button small className={styles.close} onClick={onClose} aria-label={t.game.close}>
            ×
          </Button>
        )}
        {children}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  )
}
