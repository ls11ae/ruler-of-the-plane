import { SETS, type RoadsLevelId } from '../../../core/games/roads/levels'
import type { Language } from '../../i18n'
import type { BoardInfo } from '../registry'
import { de } from './i18n.de'
import { en } from './i18n.en'

const texts = { de, en }

/**
 * A fixed map: the fastest first (seconds plus 20 per hint); in "Umwege" the shortest network first (km).
 * The Unity maps keep their old keys (`roads/mst/ktLevel1`), the newer sets' ids are their keys
 * (`roads/steiner/1-gabel`).
 */
export const boardOf = (id: RoadsLevelId) =>
  id.startsWith('roads/') ? id : `roads/${id.replace('kings-taxes/', '')}`

export function describeBoard(key: string, language: Language): BoardInfo | null {
  const t = texts[language]
  for (const { set, ids } of SETS) {
    const i = ids.findIndex((id) => boardOf(id) === key)
    if (i < 0) continue
    const format = set === 'spanner' ? t.km : t.time
    return { title: `${t.sets[set]} ${i + 1}`, spec: { higherIsBetter: false }, format }
  }
  return null
}
