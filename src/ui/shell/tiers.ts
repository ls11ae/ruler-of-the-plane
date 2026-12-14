import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Tier } from '../../core/tiers'
import { GAME_TIERS, type GameId } from '../games/registry'
import { roadsTierBeforeUmwege, useSettings } from './settings'
import { persistStorage } from './storage'
import { useUi } from './ui'

interface TierMemory {
  /** The tier each game was last played in on this device. */
  last: Partial<Record<GameId, Tier>>
  setLast(game: GameId, tier: Tier): void
  reset(): void
}

export const useTierMemory = create<TierMemory>()(
  persist(
    (set) => ({
      last: {},
      setLast: (game, tier) =>
        set((s) => (s.last[game] === tier ? s : { last: { ...s.last, [game]: tier } })),
      reset: () => set({ last: {} }),
    }),
    {
      name: 'rotp-tiers',
      version: 2,
      storage: persistStorage,
      partialize: ({ last }) => ({ last }),
      // Version 1: "Straßenbau" had three tiers (its "Mittel" is "Knifflig" now).
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as { last?: TierMemory['last'] }
        const last = old.last ?? {}
        return { last: version < 2 ? roadsTierBeforeUmwege(last) : last } as TierMemory
      },
    },
  ),
)

// The next visitor gets the booth (kiosk start and timeout, "Nächste Person"): forget the tiers played.
useUi.subscribe((s, prev) => {
  if (s.visitor !== prev.visitor) useTierMemory.getState().reset()
})

/** The tier a game's tier screen marks: the last one played here, else the staff's default. */
export interface SuggestedTier<T extends Tier = Tier> {
  tier: T
  /** Why it is marked; null: nothing known, the screen starts with "Leicht" unmarked. */
  reason: 'last' | 'staff' | null
}

/** The suggestion among a game's tiers (a stored tier the game does not have is ignored). */
export function suggestedTier<T extends Tier>(
  last: Tier | undefined,
  staff: Tier | undefined,
  tiers: readonly [T, ...T[]],
): SuggestedTier<T> {
  const has = (tier: Tier | undefined): tier is T =>
    tier !== undefined && (tiers as readonly Tier[]).includes(tier)
  if (has(last)) return { tier: last, reason: 'last' }
  if (has(staff)) return { tier: staff, reason: 'staff' }
  return { tier: tiers[0], reason: null }
}

/** The tiers of a game, as the registry declares them. */
export type TierOf<G extends GameId> = (typeof GAME_TIERS)[G][number]

export function useSuggestedTier<G extends GameId>(game: G): SuggestedTier<TierOf<G>> {
  const last = useTierMemory((s) => s.last[game])
  const staff = useSettings((s) => s.tierDefaults[game])
  return suggestedTier<TierOf<G>>(
    last,
    staff,
    GAME_TIERS[game] as readonly Tier[] as [TierOf<G>, ...TierOf<G>[]],
  )
}
