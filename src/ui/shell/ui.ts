import { create } from 'zustand'

/** Transient UI state of the shell (not persisted). */
interface UiState {
  staffOpen: boolean
  attract: boolean
  /**
   * Counts the visitors: the per-visitor reset (tiers, game progress, the player's name) runs whenever it
   * changes, i.e. when the attract screen comes up (kiosk start and timeout) and at "Nächste Person".
   */
  visitor: number
  /** `?scoreboard`: this window shows only the day's leaderboards (a second screen at the booth). */
  scoreboard: boolean
  openStaff(): void
  closeStaff(): void
  showAttract(): void
  hideAttract(): void
  /** The next visitor, without the attract screen ("Nächste Person"). */
  nextVisitor(): void
}

export const useUi = create<UiState>()((set) => ({
  staffOpen: false,
  attract: false,
  visitor: 0,
  scoreboard: false,
  openStaff: () => set({ staffOpen: true, attract: false }),
  closeStaff: () => set({ staffOpen: false }),
  showAttract: () => set((s) => (s.attract ? s : { attract: true, visitor: s.visitor + 1 })),
  hideAttract: () => set({ attract: false }),
  nextVisitor: () => set((s) => ({ visitor: s.visitor + 1 })),
}))
