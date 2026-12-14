import { create } from 'zustand'
import type { LeaderboardEntry } from '../../core/leaderboard'
import { useUi } from '../shell/ui'

/** How long a row is held until the staff are asked to remove it (as in tsp-boards). */
export const LONG_PRESS_MS = 1500

/** An entry the staff asked to remove (long press or Shift+Delete on its row), waiting for the confirmation. */
export interface RemovalRequest {
  board: string
  entry: LeaderboardEntry
  /** Its place in today's list, and how the list writes its score: the confirmation repeats the row. */
  place: number
  format: (score: number) => string
  /** Where the focus goes back to: the row, or its list once the row is gone. */
  row: HTMLElement | null
  list: HTMLElement | null
}

interface Removal {
  request: RemovalRequest | null
  ask(request: RemovalRequest): void
  close(): void
}

/**
 * The one confirmation for removing a leaderboard entry (`RemoveEntryDialog`, mounted once by the app):
 * it stays open when the list that asked turns its page or goes away, and the second screen stops turning
 * pages while it is open.
 */
export const useRemoval = create<Removal>()((set) => ({
  request: null,
  ask: (request) => set({ request }),
  close: () => set({ request: null }),
}))

// The next visitor never finds a question the staff left open.
useUi.subscribe((s, prev) => {
  if (s.visitor !== prev.visitor) useRemoval.getState().close()
})
