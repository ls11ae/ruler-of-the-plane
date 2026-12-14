import type { Vec2 } from '../../geometry/types'
import { normalise, roadKey, roadLength, roadsByLength, type Road } from './mst'

/**
 * "Umwege" (Straßenbau): geometric t-spanners. A network of roads between the places is valid when for
 * every two places the shortest route along the roads is at most t times their straight-line distance;
 * the ratio is the pair's detour, the largest one the network's dilation. The game asks for a valid
 * network with as little road as possible (NP-hard; the maps carry the optimum, computed offline by
 * `scripts/roads/spanner.py`). The computer of "Mensch gegen Maschine" is the greedy t-spanner: roads by
 * length, each built only if the current route between its ends is longer than t times the straight line.
 */

/**
 * A detour counts as at most t up to this share (floating point only: the maps keep every pair of the
 * stored networks at least 0.2 % away from t, and the Python generator uses the same tolerance).
 */
export const DETOUR_TOLERANCE = 1e-9

export const withinFactor = (factor: number, t: number) => factor <= t * (1 + DETOUR_TOLERANCE)

/** Shortest routes between all places along the roads (Floyd–Warshall: a map has at most 14 places). */
export interface Routes {
  n: number
  /** Route length from a to b at a * n + b; Infinity without a route. */
  length: Float64Array
  /** The place after a on the route from a to b, at a * n + b; -1 without a route. */
  next: Int32Array
}

export function allRoutes(points: readonly Vec2[], roads: readonly Road[]): Routes {
  const n = points.length
  const length = new Float64Array(n * n).fill(Infinity)
  const next = new Int32Array(n * n).fill(-1)
  for (let a = 0; a < n; a++) {
    length[a * n + a] = 0
    next[a * n + a] = a
  }
  for (const road of roads) {
    const [a, b] = road
    const l = roadLength(points, road)
    if (l < length[a * n + b]!) {
      length[a * n + b] = length[b * n + a] = l
      next[a * n + b] = b
      next[b * n + a] = a
    }
  }
  for (let k = 0; k < n; k++) {
    for (let a = 0; a < n; a++) {
      const ak = length[a * n + k]!
      if (ak === Infinity) continue
      for (let b = 0; b < n; b++) {
        const via = ak + length[k * n + b]!
        if (via < length[a * n + b]!) {
          length[a * n + b] = via
          next[a * n + b] = next[a * n + k]!
        }
      }
    }
  }
  return { n, length, next }
}

/** The places along the shortest route from a to b (a first, b last); null without a route. */
export function routeOf({ n, next }: Routes, a: number, b: number): number[] | null {
  if (next[a * n + b] === -1) return null
  const places = [a]
  for (let at = a; at !== b;) {
    at = next[at * n + b]!
    places.push(at)
  }
  return places
}

/** A pair of places and its detour: route length / straight-line distance (Infinity without a route). */
export interface PairDetour {
  a: number
  b: number
  factor: number
}

/** The detour of every pair a < b. */
export function pairDetours(points: readonly Vec2[], routes: Routes): PairDetour[] {
  const { n, length } = routes
  const pairs: PairDetour[] = []
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++)
      pairs.push({ a, b, factor: length[a * n + b]! / roadLength(points, [a, b]) })
  }
  return pairs
}

/** The pair with the largest detour (ties: the first by index); null for fewer than two places. */
export function worstPair(points: readonly Vec2[], routes: Routes): PairDetour | null {
  let worst: PairDetour | null = null
  for (const pair of pairDetours(points, routes)) if (!worst || pair.factor > worst.factor) worst = pair
  return worst
}

/** The network's largest detour (its dilation); Infinity if some places are not connected. */
export const dilation = (points: readonly Vec2[], roads: readonly Road[]) =>
  worstPair(points, allRoutes(points, roads))?.factor ?? 1

/** Whether every pair's detour is at most t. */
export const isValidSpanner = (points: readonly Vec2[], roads: readonly Road[], t: number) =>
  withinFactor(dilation(points, roads), t)

/** One decision of the greedy computer. */
export interface GreedyStep {
  road: Road
  length: number
  /** The route between the road's ends before the decision (null: none yet) and its detour. */
  route: number[] | null
  factor: number
  /** Built: the route was longer than t times the straight line (or there was none). */
  taken: boolean
}

/**
 * The greedy t-spanner (Althöfer, Das, Dobkin, Joseph, Soares, 1993): take the roads by length, shortest
 * first (ties by index), and build one only if the current route between its ends is longer than t times
 * it. The result is valid, and in the plane never more than a constant factor longer than the shortest
 * valid network (for fixed t), but not the shortest. Returns every decision.
 */
export function greedySpanner(
  points: readonly Vec2[],
  t: number,
): { roads: Road[]; length: number; steps: GreedyStep[] } {
  const roads: Road[] = []
  const steps: GreedyStep[] = []
  let total = 0
  let routes = allRoutes(points, roads)
  for (const { road, length } of roadsByLength(points)) {
    const [a, b] = road
    const factor = routes.length[a * routes.n + b]! / length
    const taken = !withinFactor(factor, t)
    steps.push({ road, length, route: routeOf(routes, a, b), factor, taken })
    if (taken) {
      roads.push(road)
      total += length
      routes = allRoutes(points, roads)
    }
  }
  return { roads, length: total, steps }
}

/**
 * A detour as the game shows it: rounded up to two decimals, so a network whose largest detour reads
 * "1,5" is valid at t = 1.5 and one just above t never reads as t. (Up to 1e-8 above a hundredth still
 * reads as that hundredth: floating-point noise on detours that are exactly t.)
 */
export const shownFactor = (factor: number) =>
  factor === Infinity ? Infinity : Math.ceil(factor * 100 - 1e-6) / 100

/**
 * A hint for "Umwege", toward the stored optimum: while places are apart, an optimum road that joins two
 * parts (`build`); while a detour is too large, a missing road of the optimum's route between the worst
 * pair (`detour`, the one that shortens that pair's route most); once valid, a road outside the optimum
 * that can go (`remove`, the longest), else one outside the optimum (`notOptimal`). Hints only ever add
 * optimum roads and take away others, so following them ends at the optimum. Null: the network is
 * valid and uses only optimum roads (so it is optimal).
 */
export type SpannerHint = { kind: 'build' | 'detour' | 'remove' | 'notOptimal'; road: Road } | null

export function spannerHint(
  points: readonly Vec2[],
  roads: readonly Road[],
  t: number,
  optimum: readonly Road[],
): SpannerHint {
  const built = new Set(roads.map(roadKey))
  const missing = optimum.filter((r) => !built.has(roadKey(r)))
  const routes = allRoutes(points, roads)
  const { n } = routes
  const joined = (a: number, b: number) => routes.length[a * n + b]! < Infinity
  const apart = missing.filter(([a, b]) => !joined(a, b))
  if (apart.length > 0) {
    const shortest = apart.reduce((x, y) => (roadLength(points, y) < roadLength(points, x) ? y : x))
    return { kind: 'build', road: shortest }
  }
  const worst = worstPair(points, routes)
  if (worst && !withinFactor(worst.factor, t)) {
    const { a, b } = worst
    const route = routeOf(allRoutes(points, optimum), a, b)!
    const legs = route.slice(1).map((p, i) => normalise(route[i]!, p))
    const candidates = legs.filter((r) => !built.has(roadKey(r)))
    let best = candidates[0]!
    let bestLength = Infinity
    for (const r of candidates) {
      const l = allRoutes(points, [...roads, r]).length[a * n + b]!
      if (l < bestLength - 1e-12) {
        best = r
        bestLength = l
      }
    }
    return { kind: 'detour', road: best }
  }
  const inOptimum = new Set(optimum.map(roadKey))
  const extra = roads
    .filter((r) => !inOptimum.has(roadKey(r)))
    .sort((x, y) => roadLength(points, y) - roadLength(points, x))
  if (extra.length === 0) return null
  const removable = extra.find((r) =>
    isValidSpanner(
      points,
      roads.filter((x) => x !== r),
      t,
    ),
  )
  return removable ? { kind: 'remove', road: removable } : { kind: 'notOptimal', road: extra[0]! }
}
