import type { ComponentType } from 'react'
import type { BoardSpec } from '../../core/leaderboard'
import { THREE_TIERS, TIERS, type Tier } from '../../core/tiers'
import type { Language } from '../i18n'

/** The games on the start map, in map order. Each lives in `src/ui/games/<id>/` and `src/core/games/<id>/`. */
export const GAME_IDS = ['art-gallery', 'voronoi', 'frechet', 'lawn-mowing', 'roads'] as const
export type GameId = (typeof GAME_IDS)[number]

export function isGameId(id: string): id is GameId {
  return (GAME_IDS as readonly string[]).includes(id)
}

/**
 * Each game's difficulty tiers, in order: "Leicht", "Mittel", "Schwer", and in a game with four sets of
 * levels also "Knifflig" before "Schwer" (only "Straßenbau": "Umwege" is "Mittel", "Kreuzungen"
 * "Knifflig"). The tier screen, the level picker and the staff's "Schwierigkeit beim Start" show these
 * (here, so the shell knows them without loading the game).
 */
export const GAME_TIERS = {
  'art-gallery': THREE_TIERS,
  voronoi: THREE_TIERS,
  frechet: THREE_TIERS,
  'lawn-mowing': THREE_TIERS,
  roads: TIERS,
} as const satisfies Record<GameId, readonly Tier[]>

export const tiersOf = (id: GameId): readonly Tier[] => GAME_TIERS[id]

/**
 * A game is a folder `src/ui/games/<id>/` whose `index.tsx` default-exports the game screen. Games are
 * discovered at build time, so adding a game touches no shared file, and each is a separate chunk.
 */
export type GameModule = { default: ComponentType }

const modules = import.meta.glob<GameModule>('./*/index.tsx')

const loaders = new Map<string, () => Promise<GameModule>>(
  Object.entries(modules).map(([path, load]) => [path.split('/')[1]!, load]),
)

/** Whether the game has been built (its folder exists). */
export function isImplemented(id: GameId): boolean {
  return loaders.has(id)
}

export function gameLoader(id: GameId): (() => Promise<GameModule>) | undefined {
  return loaders.get(id)
}

/** What the attract screen gives a game's demo. */
export interface AttractProps {
  /** How often this game's demo has been shown since the attract screen opened (to vary the level). */
  round: number
  /** The demo has told its story (after about 20–30 s): the attract screen moves on to the next game. */
  onDone: () => void
}

export type AttractModule = { default: ComponentType<AttractProps> }

/**
 * Optionally, `src/ui/games/<id>/attract.tsx` default-exports a demo that the attract screen of the kiosk
 * mode shows in turn with the other games' demos (e.g. the computer solving a level). Discovered like
 * the games.
 */
const attractModules = import.meta.glob<AttractModule>('./*/attract.tsx')

const attractLoaders = new Map<string, () => Promise<AttractModule>>(
  Object.entries(attractModules).map(([path, load]) => [path.split('/')[1]!, load]),
)

export function attractLoader(id: GameId): (() => Promise<AttractModule>) | undefined {
  return attractLoaders.get(id)
}

/** A leaderboard as the overview shows it: titled as the game names the level, scores in its units. */
export interface BoardInfo {
  /** E.g. "Verlies 4 · Leicht", "Insel · 10 Burgen · Schwer", "Am Teich". */
  title: string
  spec: BoardSpec
  format: (score: number) => string
}

export type BoardsModule = {
  /** The list with this key (`<game>/…`) in this language; null for a key the game no longer has. */
  describeBoard(key: string, language: Language): BoardInfo | null
}

/**
 * Each game's `src/ui/games/<id>/boards.ts` names its leaderboards (board keys and titles), for the
 * overview "Bestenliste des Tages". Loaded only there; a new set of levels only adds its keys and titles.
 */
const boardsModules = import.meta.glob<BoardsModule>('./*/boards.ts')

const boardsLoaders = new Map<string, () => Promise<BoardsModule>>(
  Object.entries(boardsModules).map(([path, load]) => [path.split('/')[1]!, load]),
)

export function boardsLoader(id: GameId): (() => Promise<BoardsModule>) | undefined {
  return boardsLoaders.get(id)
}
