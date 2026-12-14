// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { applyTableParameter, parseTableLabel, useSettings } from './settings'

/** Stores settings as an older version wrote them and loads them again. */
async function loadVersion(version: number, state: object) {
  localStorage.setItem('rotp-settings', JSON.stringify({ state, version }))
  await useSettings.persist.rehydrate()
  return useSettings.getState()
}

describe('settings', () => {
  it('turns the old difficulty of the computer opponents into the tier of "Erobere das Land"', async () => {
    const old = { language: 'en', kiosk: true, disabledGames: ['roads'] }
    expect((await loadVersion(1, { ...old, difficulty: 'hard' })).tierDefaults).toEqual({ voronoi: 'hard' })
    expect((await loadVersion(1, { ...old, difficulty: 'easy' })).tierDefaults).toEqual({ voronoi: 'easy' })
    // "normal" was the default, so it is no choice of the staff.
    const s = await loadVersion(1, { ...old, difficulty: 'normal' })
    expect(s.tierDefaults).toEqual({})
    expect(s).toMatchObject(old)
    expect('difficulty' in s).toBe(false)
  })

  it('keeps the set the staff suggested for "Straßenbau": its old "Mittel" is "Knifflig" now', async () => {
    const tierDefaults = { roads: 'medium', voronoi: 'medium' }
    expect((await loadVersion(2, { language: 'de', tierDefaults })).tierDefaults).toEqual({
      roads: 'tricky',
      voronoi: 'medium',
    })
    expect((await loadVersion(2, { tierDefaults: { roads: 'hard' } })).tierDefaults).toEqual({
      roads: 'hard',
    })
    expect((await loadVersion(3, { tierDefaults: { roads: 'medium' } })).tierDefaults).toEqual({
      roads: 'medium',
    })
  })

  it('sets and clears the tier the staff suggests per game', () => {
    useSettings.getState().setTierDefault('frechet', 'medium')
    expect(useSettings.getState().tierDefaults.frechet).toBe('medium')
    useSettings.getState().setTierDefault('frechet', null)
    expect(useSettings.getState().tierDefaults).not.toHaveProperty('frechet')
  })

  it('reads a table label as tsp-boards does: letters, digits, space, _ and -, 1–12 characters', () => {
    expect(parseTableLabel('1')).toBe('1')
    expect(parseTableLabel('  Tür 2  ')).toBe('Tür 2')
    expect(parseTableLabel('links_A-3')).toBe('links_A-3')
    expect(parseTableLabel('abcdefghijkl')).toBe('abcdefghijkl')
    expect(parseTableLabel('   ')).toBe('')
    expect(parseTableLabel('abcdefghijklm')).toBeNull()
    expect(parseTableLabel('1<b>')).toBeNull()
    expect(parseTableLabel('a/b')).toBeNull()
  })

  it('keeps the table label from the address, clears it on an empty value and ignores an invalid one', () => {
    applyTableParameter('?kiosk&table=1')
    expect(useSettings.getState().table).toBe('1')
    expect(JSON.parse(localStorage.getItem('rotp-settings') ?? '{}').state.table).toBe('1')
    applyTableParameter('?kiosk')
    expect(useSettings.getState().table).toBe('1')
    applyTableParameter('?table=%3Cscript%3E')
    expect(useSettings.getState().table).toBe('1')
    applyTableParameter('?table=')
    expect(useSettings.getState().table).toBe('')
  })
})
