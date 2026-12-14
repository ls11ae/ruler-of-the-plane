import { describe, expect, it } from 'vitest'
import { LAWNS } from '../../core/games/lawn-mowing/rules'
import { SETS } from '../../core/games/roads/levels'
import { WALK_IDS } from '../../core/games/frechet/levels'
import { WOODS_IDS } from '../../core/games/frechet/woods/shapes'
import { TIER_LEVELS } from '../../core/games/art-gallery/rules'
import * as artGallery from './art-gallery/boards'
import * as voronoi from './voronoi/boards'
import * as frechet from './frechet/boards'
import * as lawn from './lawn-mowing/boards'
import * as roads from './roads/boards'

describe('board titles of the overview', () => {
  it('name every list as its game names the level', () => {
    expect(artGallery.describeBoard(artGallery.boardOf(TIER_LEVELS.medium[3]!), 'de')!.title).toBe(
      'Verlies 4 · Mittel',
    )
    expect(voronoi.describeBoard('voronoi/map1-island/10/hard', 'de')!.title).toBe(
      'Insel · 10 Burgen · Schwer',
    )
    expect(voronoi.describeBoard('voronoi/map2-river-valley/5/normal', 'en')!.title).toBe(
      'River Valley · 5 castles · Medium',
    )
    expect(frechet.describeBoard(frechet.parkBoard('pond'), 'de')!.title).toBe('Am Teich')
    expect(frechet.describeBoard(frechet.woodsBoard('lamp'), 'de')!.title).toBe('Im Wald · Laternenpfahl')
    expect(lawn.describeBoard(lawn.boardOf('lawn-mowing/lawn3', 2), 'de')!.title).toBe('Rasen 3 · zwei Mäher')
    expect(roads.describeBoard('roads/steiner/2-viereck', 'de')!.title).toBe('Kreuzungen 2')
    expect(roads.describeBoard('roads/mst/ktLevel1', 'de')!.title).toBe('Von Ort zu Ort 1')
    expect(roads.describeBoard('roads/tsp/ktLevel3', 'en')!.title).toBe('Place to place 8')
  })

  it('know every list a game records, and no other key', () => {
    const keys = [
      ...Object.values(TIER_LEVELS).flatMap((names) =>
        names.map((n) => artGallery.describeBoard(artGallery.boardOf(n), 'de')),
      ),
      ...WALK_IDS.map((id) => frechet.describeBoard(frechet.parkBoard(id), 'de')),
      ...WOODS_IDS.map((id) => frechet.describeBoard(frechet.woodsBoard(id), 'de')),
      ...LAWNS.flatMap((id) => [1, 2].map((k) => lawn.describeBoard(lawn.boardOf(id, k), 'de'))),
      ...SETS.flatMap(({ ids }) => ids.map((id) => roads.describeBoard(roads.boardOf(id), 'de'))),
    ]
    expect(keys.every((info) => info !== null)).toBe(true)
    expect(roads.describeBoard('roads/steiner/1-dreieck', 'de')).toBeNull()
    expect(voronoi.describeBoard('voronoi/map1-island/7/hard', 'de')).toBeNull()
    expect(frechet.describeBoard('frechet/own', 'de')).toBeNull()
  })

  it('format the scores in the game’s units', () => {
    expect(artGallery.describeBoard('art-gallery/agLevel3_2', 'de')!.format(2034)).toBe('2 Fackeln, 0:34 min')
    expect(frechet.describeBoard('frechet/pond', 'de')!.format(250)).toBe('2,5 m')
    expect(voronoi.describeBoard('voronoi/map1-island/5/easy', 'de')!.spec.higherIsBetter).toBe(true)
  })
})
