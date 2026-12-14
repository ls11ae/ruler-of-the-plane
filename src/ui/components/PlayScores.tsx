import { useState } from 'react'
import type { BoardSpec } from '../../core/leaderboard'
import { useT } from '../i18n'
import { useBooth } from '../shell/booth'
import { Button } from './Button'
import { PlayerNameLine, ScoreList } from './Leaderboard'
import { useListTitle, useNameLabel } from './leaderboardHooks'
import styles from './Leaderboard.module.css'
import { Overlay } from './Overlay'
import { useMedia } from './useMedia'

/** Portrait screens (phones): the list waits behind a button below the board. */
export const COMPACT_QUERY = '(max-aspect-ratio: 1 / 1)'

export interface PlayScoresProps {
  /** Today's list of the level being played. */
  board: string
  spec: BoardSpec
  format: (score: number) => string
}

/**
 * Today's list while playing (Kevin 2026-12-14): the name line and the best ten, live. A game puts it as
 * the last child of its main row, where it is a column at the right; on portrait screens it is a bar
 * below the board whose button opens the list.
 */
export function PlayScores({ board, spec, format }: PlayScoresProps) {
  const t = useT()
  const title = useListTitle()
  const compact = useMedia(COMPACT_QUERY)
  const [open, setOpen] = useState(false)
  const label = useNameLabel()
  const me = useBooth((s) => s.me)
  if (compact) {
    return (
      <div className={styles.playBar} data-testid="play-scores">
        <span>
          {t.leaderboard.playingAs} <strong>{me ? label(me) : '…'}</strong>
        </span>
        <Button small onClick={() => setOpen(true)} aria-haspopup="dialog">
          {t.leaderboard.show}
        </Button>
        {open && (
          <Overlay title={title} onClose={() => setOpen(false)}>
            <div className={styles.panel}>
              <PlayerNameLine />
              <ScoreList board={board} spec={spec} format={format} />
            </div>
          </Overlay>
        )}
      </div>
    )
  }
  return (
    <aside className={styles.play} aria-label={title} data-testid="play-scores">
      <h2>{title}</h2>
      <PlayerNameLine />
      <ScoreList board={board} spec={spec} format={format} />
    </aside>
  )
}
