import { describe, expect, it } from 'vitest'
import { mulberry32 } from './random'
import {
  BOARD_SIZE,
  dayKey,
  drawName,
  entryOf,
  KEPT_PER_BOARD,
  migrateBoards,
  nameKey,
  placeOf,
  recordEntry,
  recordVersus,
  removeEntry,
  todaysBoard,
  todaysNames,
  todaysVersus,
  type LeaderboardEntry,
} from './leaderboard'

const DAY = '2026-11-07'
const e = (name: string, score: number, at: number, day = DAY, number?: number): LeaderboardEntry =>
  number === undefined ? { name, score, at, day } : { name, number, score, at, day }

describe('leaderboard', () => {
  it('formats local days', () => {
    expect(dayKey(new Date(2026, 10, 7, 23, 59))).toBe('2026-11-07')
    expect(dayKey(new Date(2026, 0, 1))).toBe('2026-01-01')
  })

  it('sorts by score, ties by time, and drops other days', () => {
    const entries = [e('owl', 5, 3), e('fox', 7, 2), e('cat', 5, 1), e('old', 99, 0, '2026-11-06')]
    expect(todaysBoard(entries, { higherIsBetter: true }, DAY).map((x) => x.name)).toEqual([
      'fox',
      'cat',
      'owl',
    ])
    expect(todaysBoard(entries, { higherIsBetter: false }, DAY).map((x) => x.name)).toEqual([
      'cat',
      'owl',
      'fox',
    ])
  })

  it('keeps one entry per name and day: a better result replaces it, a worse one is not stored', () => {
    const spec = { higherIsBetter: false }
    let entries: LeaderboardEntry[] = [e('owl', 1, 0, '2026-11-06', 7)]
    let r = recordEntry(entries, spec, e('owl', 20, 1, DAY, 7))
    expect(r.stored).toBe(true)
    entries = r.entries
    // Yesterday's entry of the same name is gone with yesterday.
    expect(entries).toEqual([e('owl', 20, 1, DAY, 7)])
    r = recordEntry(entries, spec, e('owl', 25, 2, DAY, 7))
    expect(r.stored).toBe(false)
    expect(r.mine).toEqual(e('owl', 20, 1, DAY, 7))
    expect(r.entries).toEqual(entries)
    // Equal is not better either (the earlier entry keeps its place).
    expect(recordEntry(entries, spec, e('owl', 20, 3, DAY, 7)).stored).toBe(false)
    r = recordEntry(entries, spec, e('owl', 12, 4, DAY, 7))
    expect(r.stored).toBe(true)
    expect(r.entries).toEqual([e('owl', 12, 4, DAY, 7)])
    // Another number is another name.
    r = recordEntry(r.entries, spec, e('owl', 30, 5, DAY, 8))
    expect(r.entries.map(nameKey)).toEqual(['owl 7', 'owl 8'])
    // Points: higher is better.
    const points = recordEntry([e('fox', 40, 1, DAY, 1)], { higherIsBetter: true }, e('fox', 41, 2, DAY, 1))
    expect(points.entries).toEqual([e('fox', 41, 2, DAY, 1)])
  })

  it('keeps all of today’s entries up to the cap and gives every entry its place', () => {
    const spec = { higherIsBetter: false }
    let entries: LeaderboardEntry[] = []
    for (let i = 0; i < KEPT_PER_BOARD + 5; i++) {
      entries = recordEntry(entries, spec, e('p', 1000 - i, i, DAY, i)).entries
    }
    expect(entries).toHaveLength(KEPT_PER_BOARD)
    // The worst went: the scores kept are the best ones.
    expect(Math.max(...entries.map((x) => x.score))).toBe(1000 - 5)
    expect(todaysBoard(entries, spec, DAY)).toHaveLength(BOARD_SIZE)
    const slow = recordEntry(entries, spec, e('slow', 5000, 999, DAY, 1))
    expect(slow.stored).toBe(false)
    expect(slow.mine).toBeNull()
    const fourteenth = todaysBoard(entries, spec, DAY).length + 4
    const sorted = [...entries].sort((a, b) => a.score - b.score)
    expect(placeOf(entries, spec, sorted[fourteenth - 1]!)).toBe(fourteenth)
    expect(entryOf(entries, spec, { name: 'p', number: 200 }, DAY)).toEqual(e('p', 800, 200, DAY, 200))
    expect(entryOf(entries, spec, { name: 'p', number: 3 }, DAY)).toBeNull()
    expect(entryOf(entries, spec, { name: 'p', number: 1000 }, DAY)).toBeNull()
  })

  it('removes an entry by value, not by position', () => {
    const entries = [e('owl', 5, 1, DAY, 7), e('fox', 6, 2, DAY, 3), e('owl', 5, 1, DAY, 8)]
    // A copy from another window: equal by value.
    expect(removeEntry(entries, { ...entries[1]! })).toEqual([entries[0], entries[2]])
    expect(removeEntry(entries, e('cat', 1, 1, DAY, 1))).toEqual(entries)
  })

  it('draws names that are not on today’s lists', () => {
    const nicknames = ['owl', 'fox']
    // Every name but one is taken: the draw finds the free one (or the last draw, if unlucky).
    const taken = new Set<string>()
    for (const n of nicknames) for (let i = 1; i <= 99; i++) taken.add(`${n} ${i}`)
    taken.delete('fox 42')
    const rng = mulberry32(3)
    const name = drawName(nicknames, new Set(['owl 1']), rng)
    expect(nicknames).toContain(name.name)
    expect(name.number).toBeGreaterThanOrEqual(1)
    expect(name.number).toBeLessThanOrEqual(99)
    // With few free names the draw avoids the taken ones whenever it finds a free one in 50 tries.
    let free = 0
    const few = new Set([...taken].slice(0, 100))
    for (let i = 0; i < 200; i++) if (!few.has(nameKey(drawName(nicknames, few, rng)))) free++
    expect(free).toBe(200)
    const boards = { a: [e('owl', 1, 1, DAY, 7), e('fox', 1, 1, '2026-11-06', 2)], b: [e('cat', 1, 1, DAY)] }
    expect(todaysNames(boards, DAY)).toEqual(new Set(['owl 7', 'cat']))
  })

  it('migrates the lists of version 1: today’s entries stay, earlier days and junk go', () => {
    const v1 = {
      'art-gallery/agLevel3_2': [
        e('owl', 3002, 5),
        e('owl', 3010, 6, DAY, 7),
        e('fox', 2000, 1, '2026-11-06'),
      ],
      'voronoi/map1-island/10/hard': [e('cat', 40, 2, '2026-11-06')],
      junk: 'x',
      bad: [{ name: 'owl' }],
    }
    expect(migrateBoards(v1, DAY)).toEqual({
      'art-gallery/agLevel3_2': [e('owl', 3002, 5), e('owl', 3010, 6, DAY, 7)],
    })
    expect(migrateBoards(null, DAY)).toEqual({})
  })

  it('counts humans against the machine per day', () => {
    let t = recordVersus(undefined, 'human', '2026-11-07')
    t = recordVersus(t, 'machine', '2026-11-07')
    t = recordVersus(t, 'human', '2026-11-07')
    expect(t).toEqual({ day: '2026-11-07', human: 2, machine: 1 })
    expect(todaysVersus(t, '2026-11-08')).toEqual({ day: '2026-11-08', human: 0, machine: 0 })
    expect(recordVersus(t, 'machine', '2026-11-08')).toEqual({ day: '2026-11-08', human: 0, machine: 1 })
  })
})
