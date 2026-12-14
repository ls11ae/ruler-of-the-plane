/**
 * Difficulty tiers, in order: "Leicht", "Mittel", "Knifflig", "Schwer". Every game has "Leicht", "Mittel"
 * and "Schwer"; "Knifflig" sits between "Mittel" and "Schwer" in a game with four sets of levels
 * ("Straßenbau"). Each game declares its tiers (`GAME_TIERS` in the game registry) and maps its levels (or,
 * in "Erobere das Land", the computer's strength) to them; the tier screen at the start of a game and its
 * level picker show them in this order.
 */
export const TIERS = ['easy', 'medium', 'tricky', 'hard'] as const
export type Tier = (typeof TIERS)[number]

/** The tiers of most games. */
export const THREE_TIERS = ['easy', 'medium', 'hard'] as const satisfies readonly Tier[]
export type ThreeTier = (typeof THREE_TIERS)[number]

export const isTier = (value: unknown): value is Tier => (TIERS as readonly unknown[]).includes(value)

/** The tier after this one among a game's tiers, if any. */
export const nextTier = <T extends Tier>(tier: T, tiers: readonly T[]): T | undefined =>
  tiers[tiers.indexOf(tier) + 1]

/** Where a level stands in its game's tiers. */
export interface TierPosition<L, T extends Tier = Tier> {
  tier: T
  /** Its index in the tier (from 0). */
  index: number
  count: number
  /** The level after it in the same tier, or the first of the next tier with levels. */
  next?: { level: L; tier: T }
}

/**
 * The tier of a level and what comes after it; undefined for a level that is in no tier. `tiers` holds the
 * levels of each of the game's tiers; they are taken in the order of {@link TIERS}.
 */
export function tierPosition<L, T extends Tier>(
  tiers: Readonly<Record<T, readonly L[]>>,
  level: L,
): TierPosition<L, T> | undefined {
  const order = TIERS.filter((t): t is T => t in tiers)
  for (const [t, tier] of order.entries()) {
    const levels = tiers[tier]
    const index = levels.indexOf(level)
    if (index < 0) continue
    let next: TierPosition<L, T>['next']
    if (index + 1 < levels.length) next = { level: levels[index + 1]!, tier }
    else {
      const later = order.slice(t + 1).find((x) => tiers[x].length > 0)
      if (later) next = { level: tiers[later][0]!, tier: later }
    }
    return { tier, index, count: levels.length, next }
  }
  return undefined
}

/** Where to start a tier: its first level without a win yet, else its first level. */
export function firstOpen<L>(levels: readonly L[], won: (level: L) => boolean): L | undefined {
  return levels.find((l) => !won(l)) ?? levels[0]
}

/** Stars collected in a tier (at most three per level) and how many there are. */
export function tierStars<L>(
  levels: readonly L[],
  stars: (level: L) => number,
): { got: number; max: number } {
  return {
    got: levels.reduce((sum, l) => sum + Math.min(3, Math.max(0, stars(l))), 0),
    max: 3 * levels.length,
  }
}
