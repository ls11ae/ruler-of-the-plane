// @vitest-environment jsdom
import { act } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { THREE_TIERS, TIERS } from '../../core/tiers'
import { GAME_IDS, GAME_TIERS } from '../games/registry'
import { useSettings } from './settings'
import { suggestedTier, useTierMemory } from './tiers'
import { useUi } from './ui'

beforeEach(() => {
  act(() => {
    useUi.setState({ attract: false })
    useTierMemory.getState().reset()
    useSettings.setState({ tierDefaults: {} })
  })
})

describe('tiers', () => {
  it('suggests the last tier played, else the staff default, else "Leicht"', () => {
    expect(suggestedTier('hard', 'medium', THREE_TIERS)).toEqual({ tier: 'hard', reason: 'last' })
    expect(suggestedTier(undefined, 'medium', THREE_TIERS)).toEqual({ tier: 'medium', reason: 'staff' })
    expect(suggestedTier(undefined, undefined, THREE_TIERS)).toEqual({ tier: 'easy', reason: null })
  })

  it('suggests only a tier the game has', () => {
    expect(suggestedTier('tricky', 'tricky', THREE_TIERS)).toEqual({ tier: 'easy', reason: null })
    expect(suggestedTier('tricky', 'hard', THREE_TIERS)).toEqual({ tier: 'hard', reason: 'staff' })
    expect(suggestedTier('tricky', undefined, TIERS)).toEqual({ tier: 'tricky', reason: 'last' })
  })

  it('declares every game\'s tiers in order, each with "Leicht", "Mittel" and "Schwer"', () => {
    for (const id of GAME_IDS) {
      const tiers: readonly string[] = GAME_TIERS[id]
      expect(tiers).toEqual(TIERS.filter((t) => tiers.includes(t)))
      expect(tiers).toEqual(expect.arrayContaining(['easy', 'medium', 'hard']))
    }
  })

  it('remembers "Kreuzungen" as "Knifflig" from before "Straßenbau" had four tiers', async () => {
    localStorage.setItem(
      'rotp-tiers',
      JSON.stringify({ state: { last: { roads: 'medium', frechet: 'medium' } }, version: 1 }),
    )
    await useTierMemory.persist.rehydrate()
    expect(useTierMemory.getState().last).toEqual({ roads: 'tricky', frechet: 'medium' })
  })

  it('forgets the tiers played when the kiosk timeout shows the attract screen', () => {
    act(() => {
      useTierMemory.getState().setLast('roads', 'medium')
      useSettings.getState().setTierDefault('roads', 'hard')
    })
    expect(useTierMemory.getState().last.roads).toBe('medium')
    act(() => useUi.getState().showAttract())
    expect(useTierMemory.getState().last).toEqual({})
    // The staff's default stays for the next visitor.
    expect(useSettings.getState().tierDefaults.roads).toBe('hard')
  })
})
