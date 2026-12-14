import type { PlayerName } from '../../core/leaderboard'
import { useT } from '../i18n'

/** "Kluge Eule 7" in the current language (an id from before the nickname list shows as it is). */
export function useNameLabel(): (player: PlayerName) => string {
  const t = useT()
  return ({ name, number }) =>
    `${name in t.nicknames ? t.nicknames[name as keyof typeof t.nicknames] : name}${number === undefined ? '' : ` ${number}`}`
}

/** "Bestenliste heute" (with the table label once one is set). */
export function useListTitle(): string {
  const t = useT()
  return t.leaderboard.title
}

/** "Bestenliste des Tages" (with the table label once one is set). */
export function useOverviewTitle(): string {
  const t = useT()
  return t.overview.title
}
