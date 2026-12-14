import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { GameHeader } from '../components/GameHeader'
import { ScoreList } from '../components/Leaderboard'
import { VersusCounter } from '../components/VersusCounter'
import { useT } from '../i18n'
import { useOverviewTitle } from '../components/leaderboardHooks'
import styles from './Overview.module.css'
import { useTodaysLists, type TodaysList } from './overview'

/** The lists shown per list on the overview. */
export const OVERVIEW_ROWS = 5
/** The second screen turns its pages this often. */
export const SCOREBOARD_PAGE_MS = 18_000

/** One list: its title (and, on the big screens, its game) and the best five. */
function ListCard({
  list,
  withGame,
  highlight,
}: {
  list: TodaysList
  withGame?: boolean
  highlight: boolean
}) {
  const t = useT()
  return (
    <article className={styles.card} aria-label={`${t.places[list.game].name}: ${list.info.title}`}>
      {withGame && <span className={styles.kicker}>{t.places[list.game].name}</span>}
      <h3>{list.info.title}</h3>
      <ScoreList
        board={list.key}
        spec={list.info.spec}
        format={list.info.format}
        limit={OVERVIEW_ROWS}
        mine={highlight ? undefined : null}
      />
    </article>
  )
}

/** "Bestenliste des Tages" (`#/bestenliste`): every list with entries today, grouped by game. */
export function OverviewPage() {
  const t = useT()
  const title = useOverviewTitle()
  const games = useTodaysLists()
  return (
    <div className={styles.screen}>
      <GameHeader title={title} status={<VersusCounter className={styles.versus} />} />
      <main className={styles.scroll} data-testid="overview">
        {games !== null && games.length === 0 && <p className={styles.empty}>{t.overview.empty}</p>}
        {games?.map(({ game, lists }) => (
          <section key={game} className={styles.game} aria-label={t.places[game].name}>
            <h2>{t.places[game].name}</h2>
            <div className={styles.cards}>
              {lists.map((list) => (
                <ListCard key={list.key} list={list} highlight />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}

/**
 * The lists as cards of equal size in a grid that fills its box, in pages of as many cards as fit, turned
 * every `pageMs` (the second screen and the attract slide; nothing scrolls there).
 */
function PagedCards({ lists, pageMs }: { lists: TodaysList[]; pageMs: number }) {
  const t = useT()
  const grid = useRef<HTMLDivElement>(null)
  const [perPage, setPerPage] = useState(lists.length || 1)
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(lists.length / perPage))
  const shown = page % pages
  const any = lists.length > 0

  // How many cards fit: the grid's columns times the rows of card height in its height.
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const measure = () => {
      const card = el.firstElementChild as HTMLElement | null
      if (!card) return
      const style = getComputedStyle(el)
      const columns = style.gridTemplateColumns.split(' ').filter(Boolean).length
      const gap = parseFloat(style.rowGap) || 0
      const rows = Math.max(1, Math.floor((el.clientHeight + gap) / (card.offsetHeight + gap)))
      setPerPage(Math.max(1, columns * rows))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [any])

  useEffect(() => {
    if (pages < 2) return
    const timer = window.setInterval(() => setPage((p) => p + 1), pageMs)
    return () => window.clearInterval(timer)
  }, [pages, pageMs])

  return (
    <>
      <div ref={grid} className={styles.grid}>
        {lists.slice(shown * perPage, (shown + 1) * perPage).map((list) => (
          <ListCard key={list.key} list={list} withGame highlight={false} />
        ))}
      </div>
      {pages > 1 && (
        <span className={styles.page} data-testid="scoreboard-page">
          {t.overview.page(shown + 1, pages)}
        </span>
      )}
    </>
  )
}

/**
 * The second screen (`?scoreboard`): only the overview, large, for a monitor beside the booth. No
 * navigation, no timeout, no attract screen; pages turn when not everything fits.
 */
export function Scoreboard() {
  const t = useT()
  const title = useOverviewTitle()
  const games = useTodaysLists()
  const lists = games?.flatMap((g) => g.lists) ?? []
  return (
    <main className={styles.scoreboard} data-testid="scoreboard">
      <header className={styles.boardHeader}>
        <h1>{title}</h1>
        <VersusCounter className={styles.versus} />
      </header>
      {games !== null && lists.length === 0 ? (
        <p className={styles.empty}>{t.overview.empty}</p>
      ) : (
        <PagedCards lists={lists} pageMs={SCOREBOARD_PAGE_MS} />
      )}
    </main>
  )
}

/** The attract screen's slide after the demos (when there are lists today); it lasts about 15 s. */
export function OverviewSlide({ lists }: { lists: TodaysList[] }) {
  return (
    <div className={styles.slide} data-testid="attract-overview">
      <PagedCards lists={lists} pageMs={7_500} />
    </div>
  )
}
