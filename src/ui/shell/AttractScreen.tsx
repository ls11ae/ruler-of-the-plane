import { Component, lazy, Suspense, useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { cartography } from '../art/cartography'
import { VersusCounter } from '../components/VersusCounter'
import { attractLoader, GAME_IDS, type AttractProps, type GameId } from '../games/registry'
import { useT } from '../i18n'
import styles from './AttractScreen.module.css'
import { OverviewSlide } from './Overview'
import { useTodaysLists } from './todaysLists'
import { useGameStates } from './places'
import { useUi } from './ui'

/** A demo that does not call `onDone` is cut off after this long. */
const MAX_DEMO_MS = 40_000
/** A game without a demo (or with a failed one) is shown this long, with its name only. */
const NO_DEMO_MS = 6_000
/** After the demos, today's leaderboards (when there are any) are shown this long. */
export const OVERVIEW_SLIDE_MS = 15_000
/** The overview's slot among the games. */
const OVERVIEW = 'overview'

/** The games' attract demos (optional `attract.tsx`), loaded on demand. */
const DEMOS = new Map<GameId, (props: AttractProps) => ReactElement>(
  GAME_IDS.flatMap((id) => {
    const load = attractLoader(id)
    if (!load) return []
    const Demo = lazy(load)
    return [[id, (props: AttractProps) => <Demo {...props} />] as const]
  }),
)

/** A demo that fails just disappears; the attract screen moves on to the next game. */
class Quiet extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override componentDidCatch() {
    this.props.onFail()
  }
  override render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Kiosk attract screen after 90 s without input: the games' demos in turn (each tells its story in
 * about 20–30 s), then today's leaderboards (when there are any), with the game's name, "Komm spielen!"
 * and the "Mensch gegen Maschine" tally below. Any click, tap or key leads to the start map (on click,
 * not on pointerdown, so the click does not land on the map below).
 */
export function AttractScreen() {
  const t = useT()
  const hide = useUi((s) => s.hideAttract)
  const states = useGameStates()
  const games = useTodaysLists()
  const lists = games?.flatMap((g) => g.lists) ?? []
  const open = GAME_IDS.filter((id) => states[id] === 'open')
  const shown: (GameId | typeof OVERVIEW)[] = [...(open.length ? open : GAME_IDS)]
  if (lists.length > 0) shown.push(OVERVIEW)
  const [slot, setSlot] = useState(0)
  const [failed, setFailed] = useState<number | null>(null)
  const item = shown[slot % shown.length]!
  const game = item === OVERVIEW ? null : item
  const round = Math.floor(slot / shown.length)
  const demo = game && states[game] === 'open' && failed !== slot ? DEMOS.get(game) : undefined
  // Moves on from this slot only (a late call of an earlier demo changes nothing).
  const done = (from: number) => () => setSlot((s) => (s === from ? s + 1 : s))
  const ms = !game ? OVERVIEW_SLIDE_MS : demo ? MAX_DEMO_MS : NO_DEMO_MS

  useEffect(() => {
    const timer = window.setTimeout(done(slot), ms)
    return () => window.clearTimeout(timer)
  }, [slot, ms])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      hide()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hide])

  return (
    <div className={styles.screen} role="dialog" aria-label={t.start.title} onClick={hide}>
      <div className={styles.stage} aria-hidden="true" data-demo={item} data-slot={slot}>
        {!game ? (
          <OverviewSlide lists={lists} />
        ) : demo ? (
          <Quiet key={slot} onFail={() => setFailed(slot)}>
            <Suspense fallback={null}>{demo({ round, onDone: done(slot) })}</Suspense>
          </Quiet>
        ) : (
          <img className={styles.bigCompass} src={cartography.compass} alt="" draggable={false} />
        )}
      </div>
      <div className={styles.band}>
        <img className={styles.compass} src={cartography.compass} alt="" draggable={false} />
        <div className={styles.names}>
          <h1 className={styles.title}>{t.start.title}</h1>
          <div key={slot} className={styles.game}>
            <strong>{game ? t.places[game].name : t.overview.title}</strong>
            <span>{game ? t.places[game].tagline : t.attract.overview}</span>
          </div>
        </div>
        <div className={styles.call}>
          <div className={styles.come}>{t.attract.come}</div>
          <div className={styles.prompt}>{t.attract.prompt}</div>
        </div>
        <VersusCounter className={styles.versus} />
      </div>
    </div>
  )
}
