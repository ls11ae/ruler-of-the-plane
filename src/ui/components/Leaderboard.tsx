import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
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
import { LONG_PRESS_MS, useRemoval } from './removal'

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
 * ("… 14. Kluge Eule 7"). The staff remove an entry by holding its row for 1.5 s, or by Shift+Delete on
 * the focused row, and confirming (`RemoveEntryDialog`).
 */
export function ScoreList({
  board,
  spec,
  format,
  limit = BOARD_SIZE,
  mine,
  removable = true,
}: {
  board: string
  spec: BoardSpec
  format: (score: number) => string
  limit?: number
  /** The entry to highlight; by default the current name's entry. */
  mine?: LeaderboardEntry | null
  /** Whether rows can be removed (not on the attract screen, where any touch wakes the app). */
  removable?: boolean
}) {
  const t = useT()
  const label = useNameLabel()
  const entries = useTodaysEntries(board, spec)
  const me = useBooth((s) => s.me)
  const ask = useRemoval((s) => s.ask)
  const press = useRef<number | null>(null)
  const release = () => {
    if (press.current !== null) window.clearTimeout(press.current)
    press.current = null
  }
  useEffect(() => release, [])
  // A given entry that was removed meanwhile is no longer highlighted (nor placed below the list).
  const given = mine !== undefined ? mine : me ? (entries.find((e) => sameName(e, me)) ?? null) : null
  const own = given && entries.some((e) => sameEntry(e, given)) ? given : null
  const isOwn = (e: LeaderboardEntry) => own !== null && sameEntry(e, own)
  const shown = entries.slice(0, limit)
  const ownPlace = own && !shown.some(isOwn) ? placeOf(entries, spec, own) : null
  if (entries.length === 0) return <p className={styles.empty}>{t.leaderboard.empty}</p>
  const askFor = (entry: LeaderboardEntry, place: number, row: HTMLElement) =>
    ask({ board, entry, place, format, row, list: row.parentElement })
  const row = (e: LeaderboardEntry, place: number) => (
    <li
      key={`${e.at}-${e.name}-${e.number ?? ''}`}
      className={isOwn(e) ? styles.mine : undefined}
      {...(removable && {
        tabIndex: 0,
        'aria-keyshortcuts': 'Shift+Delete',
        onPointerDown: (ev: ReactPointerEvent<HTMLLIElement>) => {
          release()
          if (ev.button !== 0) return
          const el = ev.currentTarget
          press.current = window.setTimeout(() => askFor(e, place, el), LONG_PRESS_MS)
        },
        onPointerUp: release,
        onPointerLeave: release,
        onPointerCancel: release,
        // A long touch would open the context menu or select the text.
        onContextMenu: (ev: ReactMouseEvent) => ev.preventDefault(),
        onKeyDown: (ev: ReactKeyboardEvent<HTMLLIElement>) => {
          if (ev.key !== 'Delete' || !ev.shiftKey) return
          // Not on to the games' own keys.
          ev.preventDefault()
          ev.stopPropagation()
          askFor(e, place, ev.currentTarget)
        },
      })}
    >
      <span className={styles.rank}>{place}.</span>
      <span className={styles.name}>{label(e)}</span>
      <span className={styles.score}>{format(e.score)}</span>
    </li>
  )
  return (
    <ol
      className={`${styles.list} ${removable ? styles.removable : ''}`}
      data-testid="score-list"
      tabIndex={removable ? -1 : undefined}
    >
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
