import { WALK_IDS, type WalkId } from '../../../core/games/frechet/levels'
import { leaderboardScore } from '../../../core/games/frechet/rules'
import { WOODS_IDS, type WoodsId } from '../../../core/games/frechet/woods/shapes'
import type { Language } from '../../i18n'
import type { BoardInfo } from '../registry'
import { de } from './i18n.de'
import { en } from './i18n.en'
import { woodsDe } from './woods/i18n.de'
import { woodsEn } from './woods/i18n.en'

export { leaderboardScore }

const texts = { de, en }
const woods = { de: woodsDe, en: woodsEn }

/** A walk in the park: the shortest longest leash first (in centimetres). */
export const parkBoard = (id: WalkId) => `frechet/${id}`
/** A walk in the woods, ranked like the park. */
export const woodsBoard = (id: WoodsId) => `frechet/woods-${id}`

export function describeBoard(key: string, language: Language): BoardInfo | null {
  const t = texts[language]
  const w = woods[language]
  const park = WALK_IDS.find((id) => parkBoard(id) === key)
  const inWoods = WOODS_IDS.find((id) => woodsBoard(id) === key)
  const title = park ? t.walks[park] : inWoods ? `${w.setTitle} · ${w.walks[inWoods]}` : null
  return title === null ? null : { title, spec: { higherIsBetter: false }, format: t.score }
}
