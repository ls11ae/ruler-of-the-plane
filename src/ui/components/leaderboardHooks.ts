import type { PlayerName } from '../../core/leaderboard'
import { useT } from '../i18n'
import { useSettings } from '../shell/settings'

/** "Kluge Eule 7" in the current language (an id from before the nickname list shows as it is). */
export function useNameLabel(): (player: PlayerName) => string {
  const t = useT()
  return ({ name, number }) =>
    `${name in t.nicknames ? t.nicknames[name as keyof typeof t.nicknames] : name}${number === undefined ? '' : ` ${number}`}`
}

/** "Tisch 1", or null without a table label. */
export function useTableLabel(): string | null {
  const t = useT()
  const table = useSettings((s) => s.table)
  return table ? t.table.label(table) : null
}

/** "Bestenliste heute", with the table label: "Bestenliste heute – Tisch 1". */
export function useListTitle(): string {
  const t = useT()
  const table = useTableLabel()
  return table ? `${t.leaderboard.title} – ${table}` : t.leaderboard.title
}

/** "Bestenliste des Tages", with the table label: "Bestenliste des Tages – Tisch 1". */
export function useOverviewTitle(): string {
  const t = useT()
  const table = useTableLabel()
  return table ? `${t.overview.title} – ${table}` : t.overview.title
}
