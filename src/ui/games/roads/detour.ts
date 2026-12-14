import { shownFactor, type GreedyStep } from '../../../core/games/roads/spanner'
import type { RoadsTexts } from './i18n.de'

/** A detour as text: "2,58×" (rounded up to hundredths), or "keine Verbindung" without a route. */
export const detourText = (factor: number, t: RoadsTexts) =>
  factor === Infinity ? t.spanner.noRoute : t.times(shownFactor(factor))

/**
 * The roads of the greedy computer's first k decisions, for the theory's board: the roads built so far,
 * and the road of the k-th decision (`current`), built or not; after the last decision only the network.
 */
export function greedySoFar(steps: readonly GreedyStep[], k: number) {
  return steps.slice(0, k).flatMap((step, i) => {
    const current = i === k - 1 && k < steps.length
    return step.taken || current ? [{ road: step.road, taken: step.taken, current }] : []
  })
}
