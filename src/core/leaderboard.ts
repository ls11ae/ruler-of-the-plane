/**
 * Local daily leaderboards and the "Mensch gegen Maschine" tally (pure logic; storage is in the UI).
 * Days are local calendar days (`YYYY-MM-DD`); entries from earlier days are dropped.
 *
 * Every visitor gets a name automatically (a nickname with a number, "Kluge Eule 7"), and every finished
 * game is recorded under it (Kevin, 2026-12-14, as in tsp-boards' event mode): one entry per name, list
 * and day, a better result replaces it, a worse one is not stored. All of today's entries are kept (up
 * to {@link KEPT_PER_BOARD}); the lists show the best {@link BOARD_SIZE}.
 */

export interface LeaderboardEntry {
  /** Nickname id from the fixed list (shown in the current language). */
  name: string
  /** The number after the nickname ("Kluge Eule 7"), 1–99; entries from before 2026-12-14 may lack it. */
  number?: number
  score: number
  /** Local day, `YYYY-MM-DD`. */
  day: string
  /** Time of the entry (ms since the epoch); earlier entries win ties. */
  at: number
}

/** A player's name: a nickname id and its number. */
export interface PlayerName {
  name: string
  number?: number
}

export interface BoardSpec {
  /** True if a higher score is better (points), false if lower is better (time, steps, torches). */
  higherIsBetter: boolean
}

/** Entries shown per list. */
export const BOARD_SIZE = 10

/** Entries kept per list and day (a busy booth day stays complete; older days are dropped anyway). */
export const KEPT_PER_BOARD = 300

/** Numbers after a nickname go from 1 to 99. */
export const NAME_NUMBER_MAX = 99

export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function compareEntries(spec: BoardSpec) {
  return (a: LeaderboardEntry, b: LeaderboardEntry) =>
    (spec.higherIsBetter ? b.score - a.score : a.score - b.score) || a.at - b.at
}

/** A name as a key (nickname and number), e.g. to compare names or collect the names in use. */
export const nameKey = ({ name, number }: PlayerName) => (number === undefined ? name : `${name} ${number}`)

export const sameName = (a: PlayerName, b: PlayerName) => nameKey(a) === nameKey(b)

/** All of today's entries, best first. */
export function todaysEntries(
  entries: readonly LeaderboardEntry[],
  spec: BoardSpec,
  today: string,
): LeaderboardEntry[] {
  return entries.filter((e) => e.day === today).sort(compareEntries(spec))
}

/** Today's entries, best first, at most {@link BOARD_SIZE}. */
export function todaysBoard(
  entries: readonly LeaderboardEntry[],
  spec: BoardSpec,
  today: string,
): LeaderboardEntry[] {
  return todaysEntries(entries, spec, today).slice(0, BOARD_SIZE)
}

/** A name's entry today (its best, should a list from before 2026-12-14 hold it twice), or null. */
export function entryOf(
  entries: readonly LeaderboardEntry[],
  spec: BoardSpec,
  player: PlayerName,
  today: string,
): LeaderboardEntry | null {
  return todaysEntries(entries, spec, today).find((e) => sameName(e, player)) ?? null
}

/** The place (1-based) of an entry among today's entries, or null if it is not on today's list. */
export function placeOf(
  entries: readonly LeaderboardEntry[],
  spec: BoardSpec,
  entry: LeaderboardEntry,
): number | null {
  const index = todaysEntries(entries, spec, entry.day).findIndex((e) => sameEntry(e, entry))
  return index < 0 ? null : index + 1
}

/**
 * Records a finished game: one entry per name and day. A better result replaces the name's entry, an
 * equal or worse one is not stored. Earlier days are dropped and at most {@link KEPT_PER_BOARD} of
 * today's entries kept (the worst go). Returns the list, whether the result was stored, and the name's
 * entry today (the new one, or the better one it already had; null only if the cap dropped it).
 */
export function recordEntry(
  entries: readonly LeaderboardEntry[],
  spec: BoardSpec,
  entry: LeaderboardEntry,
): { entries: LeaderboardEntry[]; stored: boolean; mine: LeaderboardEntry | null } {
  const today = todaysEntries(entries, spec, entry.day)
  const before = today.find((e) => sameName(e, entry))
  const better = !before || (spec.higherIsBetter ? entry.score > before.score : entry.score < before.score)
  const kept = better ? [...today.filter((e) => !sameName(e, entry)), entry] : today
  const list = kept.sort(compareEntries(spec)).slice(0, KEPT_PER_BOARD)
  const mine = list.find((e) => sameName(e, entry)) ?? null
  return { entries: list, stored: better && mine === entry, mine }
}

/** Whether two entries are the same result (stored entries are plain objects, compared by value). */
export function sameEntry(a: LeaderboardEntry, b: LeaderboardEntry): boolean {
  return a.name === b.name && a.number === b.number && a.score === b.score && a.day === b.day && a.at === b.at
}

/** The entries without `entry` (by value: the copy may come from another window). */
export function removeEntry(
  entries: readonly LeaderboardEntry[],
  entry: LeaderboardEntry,
): LeaderboardEntry[] {
  return entries.filter((e) => !sameEntry(e, entry))
}

/**
 * A new name: a nickname with a number 1–99, avoiding the names in `taken` (today's lists) as long as a
 * free one turns up within a few draws (there are 32 × 99 names).
 */
export function drawName(
  nicknames: readonly string[],
  taken: ReadonlySet<string>,
  random: () => number = Math.random,
): Required<PlayerName> {
  let name: Required<PlayerName> = { name: nicknames[0]!, number: 1 }
  for (let attempt = 0; attempt < 50; attempt++) {
    name = {
      name: nicknames[Math.floor(random() * nicknames.length)]!,
      number: 1 + Math.floor(random() * NAME_NUMBER_MAX),
    }
    if (!taken.has(nameKey(name))) break
  }
  return name
}

/** The names on today's lists. */
export function todaysNames(
  boards: Readonly<Record<string, readonly LeaderboardEntry[]>>,
  today: string,
): Set<string> {
  return new Set(
    Object.values(boards).flatMap((entries) => entries.filter((e) => e.day === today).map(nameKey)),
  )
}

/**
 * Lists stored before 2026-12-14 (version 1: today's best ten per list, picked names, an optional
 * number): today's entries stay as they were, earlier days go.
 */
export function migrateBoards(boards: unknown, today: string): Record<string, LeaderboardEntry[]> {
  if (typeof boards !== 'object' || boards === null) return {}
  const out: Record<string, LeaderboardEntry[]> = {}
  for (const [key, list] of Object.entries(boards as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const entries = list.filter(
      (e): e is LeaderboardEntry =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as LeaderboardEntry).name === 'string' &&
        typeof (e as LeaderboardEntry).score === 'number' &&
        typeof (e as LeaderboardEntry).at === 'number' &&
        (e as LeaderboardEntry).day === today,
    )
    if (entries.length) out[key] = entries
  }
  return out
}

export interface VersusTally {
  day: string
  human: number
  machine: number
}

/** Counts one game against the computer; the tally starts from 0 : 0 every day. */
export function recordVersus(
  tally: VersusTally | undefined,
  winner: 'human' | 'machine',
  today: string,
): VersusTally {
  const base = tally && tally.day === today ? tally : { day: today, human: 0, machine: 0 }
  return { ...base, [winner]: base[winner] + 1 }
}

export function todaysVersus(tally: VersusTally | undefined, today: string): VersusTally {
  return tally && tally.day === today ? tally : { day: today, human: 0, machine: 0 }
}
