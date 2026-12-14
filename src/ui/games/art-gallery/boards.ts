import {
  leaderboardScore,
  levelId,
  splitScore,
  TIER_LEVELS,
  type LevelName,
} from '../../../core/games/art-gallery/rules'
import { THREE_TIERS } from '../../../core/tiers'
import { de as shellDe } from '../../i18n/de'
import { en as shellEn } from '../../i18n/en'
import type { Language } from '../../i18n'
import type { BoardInfo } from '../registry'
import { de } from './i18n.de'
import { en } from './i18n.en'

export { leaderboardScore }

const texts = { de, en }
const shell = { de: shellDe, en: shellEn }

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')} min`

/** A dungeon's list: fewest torches, then fastest. */
export const boardOf = (name: LevelName) => levelId(name)

export function describeBoard(key: string, language: Language): BoardInfo | null {
  const t = texts[language]
  for (const tier of THREE_TIERS) {
    const i = TIER_LEVELS[tier].findIndex((name) => boardOf(name) === key)
    if (i < 0) continue
    return {
      title: `${t.picker.card(i + 1)} · ${shell[language].tiers.names[tier]}`,
      spec: { higherIsBetter: false },
      format: (score) => {
        const s = splitScore(score)
        return t.score(s.torches, formatTime(s.seconds))
      },
    }
  }
  return null
}
