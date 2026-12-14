import { shownFactor } from '../../../core/games/roads/spanner'
import type { RoadsTexts } from './i18n.de'

/** A detour as text: "2,58×" (rounded up to hundredths), or "keine Verbindung" without a route. */
export const detourText = (factor: number, t: RoadsTexts) =>
  factor === Infinity ? t.spanner.noRoute : t.times(shownFactor(factor))
