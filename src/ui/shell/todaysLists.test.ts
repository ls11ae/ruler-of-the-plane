import { describe, expect, it } from 'vitest'
import type { LeaderboardEntry } from '../../core/leaderboard'
import * as artGallery from '../games/art-gallery/boards'
import * as roads from '../games/roads/boards'
import * as voronoi from '../games/voronoi/boards'
import { todaysLists } from './todaysLists'

const day = '2026-11-07'
const entry = (name: string, score: number, at: number, d = day): LeaderboardEntry => ({
  name,
  number: 1,
  score,
  day: d,
  at,
})

describe("today's lists", () => {
  const modules = { 'art-gallery': artGallery, voronoi, roads }

  it('groups by game in map order, the most recently active list first, best entries first', () => {
    const boards = {
      'roads/steiner/2-viereck': [entry('owl', 50, 10)],
      'art-gallery/agLevel3_2': [entry('owl', 3000, 5), entry('fox', 2040, 30)],
      'art-gallery/agLevel1_3': [entry('cat', 3100, 20)],
      'voronoi/map1-island/10/hard': [entry('fox', 90, 1)],
    }
    const games = todaysLists(boards, modules, 'de', day)
    expect(games.map((g) => g.game)).toEqual(['art-gallery', 'voronoi', 'roads'])
    expect(games[0]!.lists.map((l) => l.info.title)).toEqual(['Verlies 1 · Leicht', 'Verlies 2 · Leicht'])
    expect(games[0]!.lists[0]!.entries.map((e) => e.name)).toEqual(['fox', 'owl'])
    expect(games[1]!.lists[0]!.info.title).toBe('Insel · 10 Burgen · Schwer')
    expect(games[2]!.lists[0]!.info.title).toBe('Kreuzungen 2')
  })

  it('leaves out earlier days, lists without a title and games that are not loaded', () => {
    const boards = {
      'art-gallery/agLevel3_2': [entry('owl', 3000, 5, '2026-11-06')],
      'roads/steiner/1-dreieck': [entry('owl', 50, 10)],
      'demo/tokens': [entry('owl', 2, 10)],
      'frechet/pond': [entry('owl', 200, 10)],
    }
    expect(todaysLists(boards, modules, 'de', day)).toEqual([])
  })
})
