import { useEffect, useState } from 'react'
import { todaysEntries, type LeaderboardEntry } from '../../core/leaderboard'
import {
  boardsLoader,
  GAME_IDS,
  isGameId,
  type BoardInfo,
  type BoardsModule,
  type GameId,
} from '../games/registry'
import { useLanguage, type Language } from '../i18n'
import { reloadBooth, today, useBooth } from './booth'

/** One of today's lists, as the overview shows it. */
export interface TodaysList {
  key: string
  game: GameId
  info: BoardInfo
  /** Today's entries, best first. */
  entries: LeaderboardEntry[]
  /** When its latest entry was made (the most recently active lists come first). */
  lastAt: number
}

export interface GameLists {
  game: GameId
  lists: TodaysList[]
}

export type BoardsModules = Partial<Record<GameId, BoardsModule>>

/**
 * Every list with entries today, grouped by game in map order, the most recently active first within a
 * game. Lists a game cannot name (a map it no longer has, the demo page) are left out.
 */
export function todaysLists(
  boards: Readonly<Record<string, readonly LeaderboardEntry[]>>,
  modules: BoardsModules,
  language: Language,
  day: string,
): GameLists[] {
  const byGame = new Map<GameId, TodaysList[]>()
  for (const [key, all] of Object.entries(boards)) {
    const game = key.split('/')[0]!
    if (!isGameId(game)) continue
    const info = modules[game]?.describeBoard(key, language)
    if (!info) continue
    const entries = todaysEntries(all, info.spec, day)
    if (entries.length === 0) continue
    const lastAt = Math.max(...entries.map((e) => e.at))
    byGame.set(game, [...(byGame.get(game) ?? []), { key, game, info, entries, lastAt }])
  }
  return GAME_IDS.flatMap((game) => {
    const lists = byGame.get(game)
    return lists
      ? [{ game, lists: lists.sort((a, b) => b.lastAt - a.lastAt || a.key.localeCompare(b.key)) }]
      : []
  })
}

let modules: BoardsModules | null = null
let loading: Promise<BoardsModules> | null = null

function loadBoardsModules(): Promise<BoardsModules> {
  loading ??= Promise.all(
    GAME_IDS.map(async (id) => {
      const load = boardsLoader(id)
      return [id, load ? await load() : undefined] as const
    }),
  ).then((loaded) => {
    modules = Object.fromEntries(loaded.filter(([, m]) => m)) as BoardsModules
    return modules
  })
  return loading
}

/** The games' board titles, loaded on first use (null until then). */
function useBoardsModules(): BoardsModules | null {
  const [loaded, setLoaded] = useState(modules)
  useEffect(() => {
    if (loaded) return
    let live = true
    void loadBoardsModules().then((m) => {
      if (live) setLoaded(m)
    })
    return () => {
      live = false
    }
  }, [loaded])
  return loaded
}

/** Every this often the overview reads the lists again (storage events may be missed) and checks the day. */
export const OVERVIEW_REFRESH_MS = 10_000

/** Today's lists, live (null while the board titles load). */
export function useTodaysLists(): GameLists[] | null {
  const loaded = useBoardsModules()
  const boards = useBooth((s) => s.boards)
  const language = useLanguage()
  const [day, setDay] = useState(today)
  useEffect(() => {
    const timer = window.setInterval(() => {
      reloadBooth()
      setDay(today())
    }, OVERVIEW_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [])
  return loaded ? todaysLists(boards, loaded, language, day) : null
}
