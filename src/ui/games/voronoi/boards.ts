import type { AiLevel } from '../../../core/games/voronoi/ai'
import { CASTLE_COUNTS } from '../../../core/games/voronoi/rules'
import { tierOfAi } from '../../../core/games/voronoi/tiers'
import { de as shellDe } from '../../i18n/de'
import { en as shellEn } from '../../i18n/en'
import type { Language } from '../../i18n'
import type { BoardInfo } from '../registry'
import { de } from './i18n.de'
import { en } from './i18n.en'

const texts = { de, en }
const shell = { de: shellDe, en: shellEn }
const AI_LEVELS: readonly AiLevel[] = ['easy', 'normal', 'hard']

/** A game against the computer: one list per map, castles per player and strength; most points first. */
export const boardOf = (map: string, castles: number, ai: AiLevel) => `${map}/${castles}/${ai}`

export function describeBoard(key: string, language: Language): BoardInfo | null {
  const t = texts[language]
  const [game, map, castles, ai] = key.split('/')
  if (game !== 'voronoi' || !map || !(map in t.maps)) return null
  if (!CASTLE_COUNTS.some((n) => String(n) === castles)) return null
  if (!AI_LEVELS.includes(ai as AiLevel)) return null
  return {
    title: t.boardTitle(t.maps[map]!, Number(castles), shell[language].tiers.names[tierOfAi(ai as AiLevel)]),
    spec: { higherIsBetter: true },
    format: t.result.score,
  }
}
