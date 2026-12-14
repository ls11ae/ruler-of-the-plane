import { LAWNS, type LawnId } from '../../../core/games/lawn-mowing/rules'
import type { Language } from '../../i18n'
import type { BoardInfo } from '../registry'
import { de } from './i18n.de'
import { en } from './i18n.en'

const texts = { de, en }

/** A lawn with one or two mowers: the shortest longest round first (in steps). */
export const boardOf = (lawn: LawnId, cutters: number) => `${lawn}/${cutters}`

export function describeBoard(key: string, language: Language): BoardInfo | null {
  const t = texts[language]
  for (const lawn of LAWNS) {
    for (const cutters of [1, 2]) {
      if (boardOf(lawn, cutters) !== key) continue
      // The lawns are numbered as their ids (`lawn-mowing/lawn3` is "Rasen 3").
      const number = Number(/(\d+)$/.exec(lawn)![1])
      return { title: t.boardTitle(number, cutters), spec: { higherIsBetter: false }, format: t.result.score }
    }
  }
  return null
}
