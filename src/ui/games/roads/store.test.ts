// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { LEVEL_IDS } from '../../../core/games/roads/levels'
import { useProgress } from './store'

async function loadVersion(version: number, state: object) {
  localStorage.setItem('rotp-roads', JSON.stringify({ state, version }))
  await useProgress.persist.rehydrate()
  return useProgress.getState()
}

describe('progress in "Straßenbau"', () => {
  it('keeps the map being played when the six maps of "Umwege" come after the first set', async () => {
    const seenHowTo = { mst: true, steiner: true }
    // Version 2: index 7 was the last map of "Von Ort zu Ort", 8 the first of "Kreuzungen", 20 random villages.
    expect((await loadVersion(2, { level: 7, round: 0, stars: {}, seenHowTo })).level).toBe(7)
    const steiner = await loadVersion(2, { level: 8, round: 0, stars: {}, seenHowTo })
    expect(LEVEL_IDS[steiner.level]).toBe('roads/steiner/1-gabel')
    expect(steiner.seenHowTo).toEqual(seenHowTo)
    expect((await loadVersion(2, { level: 20, round: 3, stars: {}, seenHowTo })).level).toBe(LEVEL_IDS.length)
    // Version 1: random villages came right after the first set; whoever was there goes on with "Kreuzungen".
    const v1 = await loadVersion(1, { level: 8, round: 0, stars: {}, seenHowTo: true })
    expect(LEVEL_IDS[v1.level]).toBe('roads/steiner/1-gabel')
    expect(v1.seenHowTo).toEqual({ mst: true })
    // Version 3 is kept as it is.
    expect((await loadVersion(3, { level: 9, round: 0, stars: {}, seenHowTo })).level).toBe(9)
  })
})
