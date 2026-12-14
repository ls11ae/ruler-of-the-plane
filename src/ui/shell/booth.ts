import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  dayKey,
  drawName,
  entryOf,
  migrateBoards,
  recordEntry,
  recordVersus,
  removeEntry,
  todaysEntries,
  todaysNames,
  todaysVersus,
  type BoardSpec,
  type LeaderboardEntry,
  type PlayerName,
  type VersusTally,
} from '../../core/leaderboard'
import { de } from '../i18n/de'
import { persistStorage } from './storage'
import { useUi } from './ui'

/** The nicknames a name is drawn from (ids; shown in the current language). */
export const NICKNAMES = Object.keys(de.nicknames)

const isNickname = (name: unknown): name is string => typeof name === 'string' && name in de.nicknames

/**
 * Booth data on this device: daily leaderboards (keyed by game and level, e.g. `art-gallery/agLevel4_8`),
 * the "Mensch gegen Maschine" tally and the current player's name.
 *
 * A second window of the same browser profile (the overview on a second screen) shares this data through
 * localStorage. So every change first reads the stored state again and changes that, never a copy that may
 * be older (in tsp-boards a removal in the overview window could come back when the game window wrote
 * its stale copy), and a `storage` event from the other window reads it again too.
 */
interface BoothState {
  boards: Record<string, LeaderboardEntry[]>
  versus?: VersusTally
  /** The current player's name ("Kluge Eule 7"): new for every visitor in kiosk mode. */
  me?: PlayerName
  /**
   * Records a finished game under the current name: one entry per name, list and day, the better one
   * kept. Returns the name's entry today and whether this result was stored.
   */
  record(board: string, spec: BoardSpec, score: number): { mine: LeaderboardEntry | null; stored: boolean }
  /** Removes one entry (staff, at the booth). */
  remove(board: string, entry: LeaderboardEntry): void
  /** "Anderer Name": a new name, not one on today's lists. Entries already made keep their name. */
  newName(): PlayerName
  /** The current name, drawn first if there is none. */
  ensureName(): PlayerName
  recordVersus(winner: 'human' | 'machine'): void
  resetBoards(): void
  resetVersus(): void
}

export const today = () => dayKey(new Date())

type Stored = Pick<BoothState, 'boards' | 'versus' | 'me'>

/** Reads the stored booth data again (synchronously: localStorage), e.g. before every change. */
export function reloadBooth(): void {
  void useBooth.persist.rehydrate()
}

export const useBooth = create<BoothState>()(
  persist(
    (set, get) => {
      /** The current state as stored, read again first (another window may have changed it). */
      const fresh = () => {
        reloadBooth()
        return get()
      }
      const draw = (boards: Record<string, LeaderboardEntry[]>): PlayerName =>
        drawName(NICKNAMES, todaysNames(boards, today()))
      return {
        boards: {},
        record(board, spec, score) {
          const s = fresh()
          const me = s.me ?? draw(s.boards)
          const entry: LeaderboardEntry = { ...me, score, day: today(), at: Date.now() }
          const { entries, stored, mine } = recordEntry(s.boards[board] ?? [], spec, entry)
          set({ boards: { ...s.boards, [board]: entries }, me })
          return { mine, stored }
        },
        remove(board, entry) {
          const s = fresh()
          set({ boards: { ...s.boards, [board]: removeEntry(s.boards[board] ?? [], entry) } })
        },
        newName() {
          const me = draw(fresh().boards)
          set({ me })
          return me
        },
        ensureName() {
          return fresh().me ?? get().newName()
        },
        recordVersus(winner) {
          const s = fresh()
          set({ versus: recordVersus(s.versus, winner, today()) })
        },
        resetBoards: () => {
          fresh()
          set({ boards: {} })
        },
        resetVersus: () => {
          fresh()
          set({ versus: undefined })
        },
      }
    },
    {
      name: 'rotp-booth',
      version: 2,
      storage: persistStorage,
      partialize: ({ boards, versus, me }): Stored => ({ boards, versus, me }),
      // Version 1 (until 2026-12-14): today's best ten per list under names picked after the game. Its
      // entries stay; the name a visitor picked last is kept, as the device's name.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<Stored>
        const me = old.me && isNickname(old.me.name) ? old.me : undefined
        const stored: Stored = {
          boards: version < 2 ? migrateBoards(old.boards, today()) : (old.boards ?? {}),
          versus: old.versus,
        }
        if (me) stored.me = me
        return stored
      },
    },
  ),
)

// The other window (the overview on a second screen, or the game) changed the booth data: read it again.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === 'rotp-booth') reloadBooth()
  })
}

// In kiosk mode every visitor gets a new name: at the start, at the attract screen and with "Nächste
// Person" (the per-visitor reset). Without kiosk mode the device keeps its name.
useUi.subscribe((s, prev) => {
  if (s.visitor !== prev.visitor) useBooth.getState().newName()
})

/** Today's entries of a list, best first (all of them; the views show the best ten). */
export function useTodaysEntries(board: string, spec: BoardSpec): LeaderboardEntry[] {
  const entries = useBooth((s) => s.boards[board])
  return todaysEntries(entries ?? [], spec, today())
}

/** The current name's entry today in a list, or null. */
export function useMyEntry(board: string, spec: BoardSpec): LeaderboardEntry | null {
  const entries = useBooth((s) => s.boards[board])
  const me = useBooth((s) => s.me)
  return me ? entryOf(entries ?? [], spec, me, today()) : null
}

export function useVersus(): VersusTally {
  return todaysVersus(
    useBooth((s) => s.versus),
    today(),
  )
}
