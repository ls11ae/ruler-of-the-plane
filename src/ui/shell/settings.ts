import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isTier, type Tier } from '../../core/tiers'
import type { GameId } from '../games/registry'
import type { Language } from '../i18n'
import { persistStorage } from './storage'

export interface Settings {
  language: Language
  /** Booth mode: idle timeout to the attract screen. Off on the public site unless `?kiosk` is given. */
  kiosk: boolean
  /** Games the staff switched off for the booth. */
  disabledGames: GameId[]
  /**
   * The tier the staff suggests per game: the tier screen marks it while the device has no last tier
   * for the game (after the kiosk reset, for the next visitor). In "Erobere das Land" it is the
   * computer's strength.
   */
  tierDefaults: Partial<Record<GameId, Tier>>
  /**
   * The booth table's label ("1" shows as "Tisch 1") on the start map and in the leaderboards' headings,
   * when two laptops stand side by side; '' for none. Display only.
   */
  table: string
  setLanguage(language: Language): void
  setKiosk(kiosk: boolean): void
  setGameEnabled(id: GameId, enabled: boolean): void
  /** null: no suggestion (the tier screen starts with "Leicht"). */
  setTierDefault(id: GameId, tier: Tier | null): void
  setTable(table: string): void
}

type Stored = Pick<Settings, 'language' | 'kiosk' | 'disabledGames' | 'tierDefaults' | 'table'>

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      language: 'de',
      kiosk: false,
      disabledGames: [],
      tierDefaults: {},
      table: '',
      setLanguage: (language) => set({ language }),
      setKiosk: (kiosk) => set({ kiosk }),
      setGameEnabled: (id, enabled) =>
        set((s) => ({
          disabledGames: enabled
            ? s.disabledGames.filter((g) => g !== id)
            : [...new Set([...s.disabledGames, id])],
        })),
      setTierDefault: (id, tier) =>
        set((s) => {
          const tierDefaults = { ...s.tierDefaults }
          if (tier) tierDefaults[id] = tier
          else delete tierDefaults[id]
          return { tierDefaults }
        }),
      setTable: (table) => set({ table }),
    }),
    {
      name: 'rotp-settings',
      version: 3,
      storage: persistStorage,
      partialize: ({ language, kiosk, disabledGames, tierDefaults, table }): Stored => ({
        language,
        kiosk,
        disabledGames,
        tierDefaults,
        table,
      }),
      // Version 1 had one difficulty for the computer opponents ("normal" by default), used only by
      // "Erobere das Land": "easy" or "hard" (changed by the staff) becomes its suggested tier. Up to
      // version 2 "Straßenbau" had three tiers: its "Mittel" ("Kreuzungen") is "Knifflig" now.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<Stored> & { difficulty?: unknown }
        const { difficulty, ...rest } = old
        if (version >= 3) return { ...rest, tierDefaults: rest.tierDefaults ?? {} } as Stored
        if (version === 2)
          return { ...rest, tierDefaults: roadsTierBeforeUmwege(rest.tierDefaults ?? {}) } as Stored
        return {
          ...rest,
          tierDefaults: isTier(difficulty) ? { voronoi: difficulty } : {},
        } as Stored
      },
    },
  ),
)

/**
 * Tiers stored before "Straßenbau" got four (2026-12-14): its "Mittel" was "Kreuzungen", which is
 * "Knifflig" now ("Mittel" is "Umwege"). The other games keep their tiers.
 */
export function roadsTierBeforeUmwege<T extends Partial<Record<GameId, Tier>>>(tiers: T): T {
  return tiers.roads === 'medium' ? { ...tiers, roads: 'tricky' } : tiers
}

/** `?kiosk` (or `?kiosk=1`) switches kiosk mode on and keeps it on; `?kiosk=0` switches it off. */
export function applyKioskParameter(search: string): void {
  const value = new URLSearchParams(search).get('kiosk')
  if (value === null) return
  useSettings.getState().setKiosk(value !== '0' && value !== 'false')
}

/** A table label: letters, digits, spaces, _ and -, 1–12 characters (as in tsp-boards). */
const TABLE_LABEL = /^[\p{L}\p{N} _-]{1,12}$/u

/** A table label as typed or given in the address: the trimmed label, '' to clear it, null if not valid. */
export function parseTableLabel(raw: string): string | null {
  const label = raw.trim()
  if (label === '') return ''
  return TABLE_LABEL.test(label) ? label : null
}

/**
 * `?table=1` labels this laptop "Tisch 1" and keeps the label (a reload keeps it); `?table=` clears it; a
 * label that is not valid changes nothing.
 */
export function applyTableParameter(search: string): void {
  const value = new URLSearchParams(search).get('table')
  if (value === null) return
  const label = parseTableLabel(value)
  if (label !== null) useSettings.getState().setTable(label)
}
