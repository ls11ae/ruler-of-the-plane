import { useEffect, useRef, useState } from 'react'
import {
  BOARD_SIZE,
  placeOf,
  sameEntry,
  sameName,
  type BoardSpec,
  type LeaderboardEntry,
} from '../../core/leaderboard'
import { useT } from '../i18n'
import { useBooth, useTodaysEntries } from '../shell/booth'
import { Button } from './Button'
import styles from './Leaderboard.module.css'
import type { LeaderboardSubmission } from './ResultScreen'
import { useListTitle, useNameLabel } from './leaderboardHooks'

/** "Du spielst als Kluge Eule 7 · Anderer Name": the current name, and a new one at any time. */
export function PlayerNameLine() {
  const t = useT()
  const label = useNameLabel()
  const me = useBooth((s) => s.me)
  const newName = useBooth((s) => s.newName)
  const ensureName = useBooth((s) => s.ensureName)
  useEffect(() => {
    if (!me) ensureName()
  }, [me, ensureName])
  return (
    <div className={styles.nameLine} data-testid="player-name">
      <span>
        {t.leaderboard.playingAs} <strong>{me ? label(me) : '…'}</strong>
      </span>
      <Button small variant="dashed" onClick={() => newName()}>
        {t.leaderboard.otherName}
      </Button>
    </div>
  )
}

/**
 * Today's list (the best ten), the current name's row highlighted and, outside the ten, its place below
 * ("… 14. Kluge Eule 7").
 */
export function ScoreList({
  board,
  spec,
  format,
  limit = BOARD_SIZE,
  mine,
}: {
  board: string
  spec: BoardSpec
  format: (score: number) => string
  limit?: number
  /** The entry to highlight; by default the current name's entry. */
  mine?: LeaderboardEntry | null
}) {
  const t = useT()
  const label = useNameLabel()
  const entries = useTodaysEntries(board, spec)
  const me = useBooth((s) => s.me)
  const own = mine !== undefined ? mine : me ? (entries.find((e) => sameName(e, me)) ?? null) : null
  const isOwn = (e: LeaderboardEntry) => own !== null && sameEntry(e, own)
  const shown = entries.slice(0, limit)
  const ownPlace = own && !shown.some(isOwn) ? placeOf(entries, spec, own) : null
  if (entries.length === 0) return <p className={styles.empty}>{t.leaderboard.empty}</p>
  const row = (e: LeaderboardEntry, place: number) => (
    <li key={`${e.at}-${e.name}-${e.number ?? ''}`} className={isOwn(e) ? styles.mine : undefined}>
      <span className={styles.rank}>{place}.</span>
      <span className={styles.name}>{label(e)}</span>
      <span className={styles.score}>{format(e.score)}</span>
    </li>
  )
  return (
    <ol className={styles.list} data-testid="score-list">
      {shown.map((e, i) => row(e, i + 1))}
      {own && ownPlace !== null && (
        <>
          <li className={styles.gap} aria-hidden="true">
            …
          </li>
          {row(own, ownPlace)}
        </>
      )}
    </ol>
  )
}

/**
 * The result screen's list: the finished game is recorded under the current name as soon as the result
 * shows (no name to pick, Kevin 2026-12-14), and today's list shows it highlighted.
 */
export function LeaderboardPanel({ submission }: { submission: LeaderboardSubmission }) {
  const t = useT()
  const title = useListTitle()
  const label = useNameLabel()
  const { board, spec, score, format } = submission
  const record = useBooth((s) => s.record)
  const [result, setResult] = useState<ReturnType<typeof record> | null>(null)
  // Once per result (React's strict mode runs effects twice in development).
  const recorded = useRef(false)
  useEffect(() => {
    if (recorded.current) return
    recorded.current = true
    setResult(record(board, spec, score))
  }, [record, board, spec, score])
  const mine = result?.mine ?? null
  return (
    <section className={styles.panel}>
      <h3>{title}</h3>
      {result && mine && (
        <p className={styles.note} data-testid="recorded">
          {/* An equal score (also the same result shown again) is the entry itself. */}
          {result.stored || mine.score === score
            ? t.leaderboard.recorded(label(mine))
            : t.leaderboard.kept(label(mine))}
        </p>
      )}
      {result && <ScoreList board={board} spec={spec} format={format} mine={mine} />}
    </section>
  )
}
