import { describe, expect, it } from 'vitest'
import type { Vec2 } from '../../geometry/types'
import { mulberry32 } from '../../random'
import { SPANNER_LEVELS } from './levels.fixture'
import { kruskal, networkLength, roadKey, roadLength, roadsByLength, type Road } from './mst'
import {
  allRoutes,
  dilation,
  greedySpanner,
  isValidSpanner,
  pairDetours,
  routeOf,
  shownFactor,
  spannerHint,
  worstPair,
} from './spanner'

const randomPoints = (seed: number, n: number): Vec2[] => {
  const rng = mulberry32(seed)
  return Array.from({ length: n }, () => [rng() * 6 - 3, rng() * 4 - 2] as Vec2)
}

/** A random network: each road with probability p. */
const randomRoads = (seed: number, n: number, p: number): Road[] => {
  const rng = mulberry32(seed)
  const roads: Road[] = []
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rng() < p) roads.push([a, b])
  return roads
}

/** The shortest route from a to b by trying every simple path (small networks only). */
function bruteRoute(points: readonly Vec2[], roads: readonly Road[], a: number, b: number): number {
  const out = new Map<number, number[]>()
  for (const [x, y] of roads) {
    out.set(x, [...(out.get(x) ?? []), y])
    out.set(y, [...(out.get(y) ?? []), x])
  }
  let best = Infinity
  const seen = new Set([a])
  const go = (at: number, length: number) => {
    if (at === b) {
      best = Math.min(best, length)
      return
    }
    for (const next of out.get(at) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      go(next, length + roadLength(points, [at, next]))
      seen.delete(next)
    }
  }
  go(a, 0)
  return best
}

/** The greedy t-spanner as written in the textbook, with its own route search (Bellman–Ford). */
function referenceGreedy(points: readonly Vec2[], t: number): Road[] {
  const roads: Road[] = []
  const distance = (a: number, b: number) => {
    const d = points.map((_, i) => (i === a ? 0 : Infinity))
    for (let round = 0; round < points.length; round++) {
      for (const [x, y] of roads) {
        const l = roadLength(points, [x, y])
        d[y] = Math.min(d[y]!, d[x]! + l)
        d[x] = Math.min(d[x]!, d[y]! + l)
      }
    }
    return d[b]!
  }
  for (const { road, length } of roadsByLength(points)) {
    if (distance(road[0], road[1]) > t * length * (1 + 1e-9)) roads.push(road)
  }
  return roads
}

/** The shortest valid network by trying every set of roads (at most 6 places). */
function bruteForceOptimum(points: readonly Vec2[], t: number): number {
  const all = roadsByLength(points).map((r) => r.road)
  let best = Infinity
  for (let mask = 0; mask < 1 << all.length; mask++) {
    const roads = all.filter((_, i) => mask & (1 << i))
    if (roads.length < points.length - 1) continue
    const length = networkLength(points, roads)
    if (length < best && isValidSpanner(points, roads, t)) best = length
  }
  return best
}

const sameRoads = (a: readonly Road[], b: readonly Road[]) =>
  [...a].map(roadKey).sort().join(' ') === [...b].map(roadKey).sort().join(' ')

describe('detours', () => {
  it("measures every pair's route as the shortest of all paths", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const n = 4 + (seed % 4)
      const points = randomPoints(seed, n)
      const roads = randomRoads(seed + 100, n, 0.45)
      const routes = allRoutes(points, roads)
      for (const { a, b, factor } of pairDetours(points, routes)) {
        const brute = bruteRoute(points, roads, a, b)
        if (brute === Infinity) expect(factor).toBe(Infinity)
        else expect(factor).toBeCloseTo(brute / roadLength(points, [a, b]), 10)
        // The route found walks along roads and is as long as its length.
        const route = routeOf(routes, a, b)
        if (brute === Infinity) expect(route).toBeNull()
        else {
          expect(route![0]).toBe(a)
          expect(route!.at(-1)).toBe(b)
          const keys = new Set(roads.map(roadKey))
          const legs = route!.slice(1).map((p, i) => [route![i]!, p] as Road)
          expect(legs.every((r) => keys.has(roadKey(r)))).toBe(true)
          expect(networkLength(points, legs)).toBeCloseTo(brute, 10)
        }
      }
    }
  })

  it('finds the worst pair and judges validity by it', () => {
    // A square with one diagonal: the other two corners go round two sides, √2 times their diagonal.
    const square: Vec2[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
    const roads: Road[] = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [0, 2],
    ]
    const worst = worstPair(square, allRoutes(square, roads))
    expect(worst).toMatchObject({ a: 1, b: 3 })
    expect(worst!.factor).toBeCloseTo(Math.SQRT2, 12)
    expect(isValidSpanner(square, roads, 1.5)).toBe(true)
    expect(isValidSpanner(square, roads, 1.4)).toBe(false)
    // Exactly t counts as valid.
    expect(isValidSpanner(square, roads, Math.SQRT2)).toBe(true)
    // Not connected: an infinite detour.
    expect(dilation(square, [[0, 1]])).toBe(Infinity)
    expect(isValidSpanner(square, [[0, 1]], 100)).toBe(false)
  })

  it('shows a detour rounded up to hundredths, so what reads as t is valid', () => {
    expect(shownFactor(1.5)).toBe(1.5)
    expect(shownFactor(1.5 + 1e-12)).toBe(1.5)
    expect(shownFactor(1.5001)).toBe(1.51)
    expect(shownFactor(2.341)).toBe(2.35)
    expect(shownFactor(Infinity)).toBe(Infinity)
  })
})

describe('the greedy t-spanner', () => {
  it('builds what the textbook version builds', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const points = randomPoints(seed, 5 + (seed % 8))
      for (const t of [1.2, 1.5, 1.7, 2, 3]) {
        const { roads, length, steps } = greedySpanner(points, t)
        expect(sameRoads(roads, referenceGreedy(points, t))).toBe(true)
        expect(length).toBeCloseTo(networkLength(points, roads), 9)
        expect(isValidSpanner(points, roads, t)).toBe(true)
        // Each step knew the route at the time of its decision.
        expect(steps.filter((s) => s.taken).map((s) => s.road)).toEqual(roads)
        for (const s of steps) expect(s.taken).toBe(!(s.factor <= t * (1 + 1e-9)))
      }
    }
  })

  it('is the minimum spanning tree for a large t', () => {
    const points = randomPoints(7, 10)
    expect(greedySpanner(points, 1000).length).toBeCloseTo(kruskal(points).length, 9)
  })
})

describe('the maps of "Umwege"', () => {
  it('has six maps, the first small, the last at most 14 places, t from 1.5, 1.7 and 2', () => {
    expect(SPANNER_LEVELS.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6])
    const sizes = SPANNER_LEVELS.map((l) => l.villages.length + l.castles.length)
    expect(sizes[0]).toBeGreaterThanOrEqual(5)
    expect(sizes[0]).toBeLessThanOrEqual(7)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(14)
    for (const l of SPANNER_LEVELS) expect([1.5, 1.7, 2]).toContain(l.t)
  })

  for (const level of SPANNER_LEVELS) {
    const points = [...level.villages, ...level.castles]
    const routes = (roads: readonly Road[]) => allRoutes(points, roads)

    it(`${level.name}: stores a valid optimum and the greedy and tree networks with their lengths`, () => {
      const { t, optimum, greedy, mst } = level
      expect(isValidSpanner(points, optimum.roads, t)).toBe(true)
      expect(networkLength(points, optimum.roads)).toBeCloseTo(optimum.length, 5)
      const g = greedySpanner(points, t)
      expect(sameRoads(g.roads, greedy.roads)).toBe(true)
      expect(g.length).toBeCloseTo(greedy.length, 5)
      expect(kruskal(points).length).toBeCloseTo(mst.length, 5)
      expect(dilation(points, mst.roads)).toBeCloseTo(mst.detour, 5)
    })

    it(`${level.name}: the tree is far from valid, the optimum no tree, no stored detour near t`, () => {
      const { t, optimum, greedy, mst } = level
      // The cheapest network forces big detours.
      expect(mst.detour).toBeGreaterThan(1.25 * t)
      expect(optimum.roads.length).toBeGreaterThanOrEqual(points.length)
      // Rounding cannot decide validity: every pair of the valid networks is 0.2 % away from t.
      for (const roads of [optimum.roads, greedy.roads]) {
        for (const { factor } of pairDetours(points, routes(roads)))
          expect(Math.abs(factor - t)).toBeGreaterThan(0.002 * t)
      }
      // The computer can be beaten.
      expect(greedy.length).toBeGreaterThan(optimum.length * 1.03)
    })

    if (points.length <= 6) {
      it(`${level.name}: the optimum equals the shortest valid network by brute force`, () => {
        expect(bruteForceOptimum(points, level.t)).toBeCloseTo(level.optimum.length, 6)
      })
    }
  }

  it('hints lead from any network to the optimum', () => {
    for (const level of SPANNER_LEVELS) {
      const points = [...level.villages, ...level.castles]
      const { t, optimum } = level
      for (const seed of [0, 1, 2, 3]) {
        // From nothing, and from random networks.
        let roads: Road[] = seed === 0 ? [] : randomRoads(seed, points.length, 0.3)
        for (let step = 0; step < 200; step++) {
          const h = spannerHint(points, roads, t, optimum.roads)
          if (!h) break
          const key = roadKey(h.road)
          const has = roads.some((r) => roadKey(r) === key)
          if (h.kind === 'build' || h.kind === 'detour') {
            expect(has).toBe(false)
            roads = [...roads, h.road]
          } else {
            expect(has).toBe(true)
            if (h.kind === 'remove')
              expect(
                isValidSpanner(
                  points,
                  roads.filter((r) => roadKey(r) !== key),
                  t,
                ),
              ).toBe(true)
            roads = roads.filter((r) => roadKey(r) !== key)
          }
        }
        expect(spannerHint(points, roads, t, optimum.roads)).toBeNull()
        expect(isValidSpanner(points, roads, t)).toBe(true)
        expect(networkLength(points, roads)).toBeCloseTo(optimum.length, 6)
      }
    }
  })
})
