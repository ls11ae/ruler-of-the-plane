/** Scoring of "Straßenbau". */

import { NEAR_OPTIMAL } from './mst'

/** Stars by hints used: none three, one two, more one. */
export const starsFor = (hints: number) => (hints === 0 ? 3 : hints === 1 ? 2 : 1)

/** Each hint adds this many seconds to the leaderboard time. */
export const HINT_PENALTY_S = 20

/** Leaderboard score: seconds to the optimal network plus the hint penalty (lower is better). */
export const leaderboardScore = (seconds: number, hints: number) =>
  Math.min(5999, Math.round(seconds) + hints * HINT_PENALTY_S)

/** "+x %" with one decimal below 10 %, so a slightly long network never reads "+0 %". */
export function percentOver(share: number): string {
  const p = share * 100
  if (p < 10) return (Math.ceil(p * 10) / 10).toFixed(1)
  return String(Math.round(p))
}

/**
 * "Umwege", "Mensch gegen Maschine": a valid network against the greedy computer's. The shorter wins; up to
 * 0.5 % apart (as near-optimal networks elsewhere: the difference cannot be seen) is a draw.
 */
export function spannerVersus(length: number, greedy: number): 'human' | 'machine' | 'draw' {
  if (length < greedy * (1 - VERSUS_DRAW)) return 'human'
  if (length > greedy * (1 + VERSUS_DRAW)) return 'machine'
  return 'draw'
}
export const VERSUS_DRAW = 0.005

/**
 * Stars in "Umwege" for a valid network: one, two when it is no longer than the greedy computer's (a draw
 * counts), three when optimal (at most 0.5 % longer than the shortest, as in "Von Ort zu Ort"). Hints cap
 * them as in the other sets.
 */
export function spannerStars(length: number, greedy: number, optimum: number, hints: number): number {
  const quality =
    length <= optimum * (1 + NEAR_OPTIMAL) ? 3 : spannerVersus(length, greedy) !== 'machine' ? 2 : 1
  return Math.min(quality, starsFor(hints))
}

/** Leaderboard score of "Umwege": the network's length in km as shown, one decimal (shorter first). */
export const spannerScore = (length: number) => Math.round(length * 10) / 10
