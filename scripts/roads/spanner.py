"""Maps of "Umwege" (Straßenbau): the shortest networks without big detours (t-spanners), computed offline.

Every map has a factor t. A network of roads between the places is valid when for every two places the
shortest route along the roads is at most t times their straight-line distance (its dilation is at most t).
The game asks for a valid network with as little road as possible. On these maps the minimum spanning tree
(the cheapest connected network) is never valid: it forces big detours between neighbours. The greedy
t-spanner (roads by length, each built only if the current route between its ends is longer than t times
the straight line) is valid, but not the shortest valid network; finding that is NP-hard.

This script takes the Unity version's point sets where they fit and draws seeded random maps for the rest,
and keeps a map when
  - the minimum spanning tree's largest detour is clearly above t, and the optimum is no tree,
  - the greedy network is at least 3 % longer than the optimum (so the computer can be beaten),
  - no road of the networks the game draws (the optimum, the greedy network, the minimum spanning tree)
    passes close to a place it does not join, and
  - no pair's route in those networks is within a hair of t (so rounding cannot decide validity).
It computes the optimum exactly with CP-SAT (OR-Tools): a binary per road, and per pair of places a route
(a path of flow 1) within its length budget t·|uv|, using only roads that can lie on such a route (a road
ab can, when |ua| + |ab| + |bv| <= t·|uv|). Maps with at most 6 places are checked against brute force.

    pip install ortools
    python3 scripts/roads/spanner.py [map numbers]

writes levels/roads/spanner/<n>-<name>.json (all maps, or the numbered ones); `npm run levels` imports them.
"""

from __future__ import annotations

import heapq
import itertools
import json
import math
import random
import re
import sys
from pathlib import Path

from ortools.sat.python import cp_model

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "levels" / "roads" / "spanner"
UNITY = ROOT / "public" / "levels" / "kings-taxes" / "spanner"

BOUNDS = (-2.8, -1.8, 2.8, 1.8)
MIN_SPACING = 0.9
# Roads of the networks the game draws keep this distance from every other place (level units).
CLEARANCE = 0.3
# The minimum spanning tree's largest detour is at least this much above t (a factor).
MST_EXCESS = 1.25
# The greedy network is at least this much longer than the optimum on generated maps.
MIN_GREEDY_EXCESS = 0.03
# No pair's detour in the drawn networks lies within this share of t (on either side).
MARGIN = 2e-3
# Validity as in the game: a detour counts as at most t up to this relative tolerance.
EPS = 1e-9
SCALE = 10**6


def dist(points, a, b):
    return math.dist(points[a], points[b])


def edges_by_length(points):
    """All roads (index pairs a < b), shortest first, ties by index (as the game's greedy computer)."""
    n = len(points)
    return sorted(itertools.combinations(range(n), 2), key=lambda e: (dist(points, *e), e))


def shortest(points, roads, source):
    """Route lengths from `source` along `roads` (Dijkstra); math.inf where there is no route."""
    n = len(points)
    adj = [[] for _ in range(n)]
    for a, b in roads:
        w = dist(points, a, b)
        adj[a].append((b, w))
        adj[b].append((a, w))
    best = [math.inf] * n
    best[source] = 0.0
    queue = [(0.0, source)]
    while queue:
        d, u = heapq.heappop(queue)
        if d > best[u]:
            continue
        for v, w in adj[u]:
            if d + w < best[v]:
                best[v] = d + w
                heapq.heappush(queue, (d + w, v))
    return best


def detours(points, roads):
    """The detour factor (route length / straight-line distance) of every pair u < v."""
    n = len(points)
    out = {}
    for u in range(n):
        row = shortest(points, roads, u)
        for v in range(u + 1, n):
            out[u, v] = row[v] / dist(points, u, v)
    return out


def valid(points, roads, t):
    return all(f <= t * (1 + EPS) for f in detours(points, roads).values())


def total(points, roads):
    return sum(dist(points, *e) for e in roads)


def greedy(points, t):
    """The greedy t-spanner: roads by length, each built if the current route is longer than t times it."""
    chosen = []
    for a, b in edges_by_length(points):
        if shortest(points, chosen, a)[b] > t * dist(points, a, b) * (1 + EPS):
            chosen.append((a, b))
    return sorted(chosen)


def mst(points):
    n = len(points)
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    tree = []
    for a, b in edges_by_length(points):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra
            tree.append((a, b))
    return sorted(tree)


def optimum(points, t, hint=None):
    """The shortest valid network by CP-SAT (the minimum-weight t-spanner)."""
    n = len(points)
    es = list(itertools.combinations(range(n), 2))
    d = {e: dist(points, *e) for e in es}
    model = cp_model.CpModel()
    x = {e: model.new_bool_var(f"x{e}") for e in es}
    for (u, v) in es:
        budget = t * d[u, v]
        # The roads that can lie on a route from u to v within its budget, in the direction of travel.
        arcs = []
        for (a, b) in es:
            for (p, q) in ((a, b), (b, a)):
                if math.dist(points[u], points[p]) + d[a, b] + math.dist(points[q], points[v]) <= budget * (1 + 1e-12):
                    arcs.append((p, q, (a, b)))
        if len(arcs) == 1:
            model.add(x[u, v] == 1)
            continue
        f = {(p, q): model.new_bool_var(f"f{u}_{v}_{p}_{q}") for p, q, _ in arcs}
        for p, q, e in arcs:
            model.add_implication(f[p, q], x[e])
        nodes = {p for p, _, _ in arcs} | {q for _, q, _ in arcs}
        for w in nodes:
            out = sum(f[p, q] for p, q, _ in arcs if p == w)
            inn = sum(f[p, q] for p, q, _ in arcs if q == w)
            model.add(out - inn == (1 if w == u else -1 if w == v else 0))
        # Within the budget: lengths rounded up, the budget rounded down (the result is re-checked exactly).
        model.add(
            sum(math.ceil(d[e] * SCALE) * f[p, q] for p, q, e in arcs) <= math.floor(budget * SCALE)
        )
    model.minimize(sum(round(d[e] * SCALE) * x[e] for e in es))
    if hint:
        for e in es:
            model.add_hint(x[e], e in hint)
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 600
    solver.parameters.num_workers = 8
    status = solver.solve(model)
    if status != cp_model.OPTIMAL:
        raise RuntimeError("CP-SAT did not prove optimality")
    best = sorted(e for e in es if solver.value(x[e]))
    assert valid(points, best, t), "the CP-SAT network is not valid"
    return best


def brute_force(points, t):
    """The same optimum by trying every set of roads (at most 6 places)."""
    n = len(points)
    es = list(itertools.combinations(range(n), 2))
    best = None
    for k in range(n - 1, len(es) + 1):
        for subset in itertools.combinations(es, k):
            length = total(points, subset)
            if best is not None and length >= best[0] - 1e-12:
                continue
            if valid(points, subset, t):
                best = (length, sorted(subset))
    return best


def clearance(points, roads):
    """The least distance between a road and a place it does not join."""
    best = math.inf
    for a, b in roads:
        (px, py), (qx, qy) = points[a], points[b]
        dx, dy = qx - px, qy - py
        for i, (x, y) in enumerate(points):
            if i in (a, b):
                continue
            s = max(0.0, min(1.0, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy)))
            best = min(best, math.hypot(px + s * dx - x, py + s * dy - y))
    return best


def near_t(points, roads, t):
    """Whether some pair's detour in the network lies within MARGIN of t."""
    return any(abs(f - t) <= MARGIN * t for f in detours(points, roads).values())


def place(rng, count):
    x0, y0, x1, y1 = BOUNDS
    pts = []
    tries = 0
    while len(pts) < count:
        tries += 1
        if tries > 10_000:
            return None
        p = (round(rng.uniform(x0, x1), 3), round(rng.uniform(y0, y1), 3))
        if all(math.dist(p, q) >= MIN_SPACING for q in pts):
            pts.append(p)
    return pts


def accept(points, t, tree, tree_detour, g, best):
    """Why a map is not taken (None: it is)."""
    if tree_detour < t * MST_EXCESS:
        return "the tree's largest detour is too small"
    if len(best) < len(points):
        return "the optimum is a tree"
    if total(points, g) < total(points, best) * (1 + MIN_GREEDY_EXCESS):
        return "the greedy network is too close to the optimum"
    for name, roads in (("optimum", best), ("greedy", g), ("tree", tree)):
        if clearance(points, roads) < CLEARANCE:
            return f"a road of the {name} passes close to a place"
    # Only the valid networks: a detour of the tree near t does not matter.
    for name, roads in (("optimum", best), ("greedy", g)):
        if near_t(points, roads, t):
            return f"the {name} has a detour near t"
    return None


# The maps: name, t and the number of places of a seeded random map (the last place is the castle; it only
# looks different). The first maps are small; t takes the Unity levels' values.
SPECS = [
    ("ring", 2.0, 5),
    ("bucht", 1.7, 6),
    ("huegel", 1.5, 7),
    ("tal", 2.0, 9),
    ("seen", 1.7, 11),
    ("reich", 1.5, 13),
]


def unity():
    """Why the Unity version's spanner maps are not used: their measures (`python3 spanner.py unity`)."""
    for name in ("ktLevel1_1.5", "ktLevel2_1.7", "ktLevel3_2", "ktLevel4_1.5"):
        data = json.loads((UNITY / f"{name}.json").read_text())
        points = [tuple(p) for p in data["villages"] + data["castles"]]
        t = data["ratio"]
        tree = mst(points)
        g = greedy(points, t)
        line = f"{name}: {len(points)} places, t {t}, greedy {total(points, g):.3f}"
        if len(points) <= 16:
            best = optimum(points, t, set(g))
            why = accept(points, t, tree, max(detours(points, tree).values()), g, best)
            line += f", optimum {total(points, best):.3f}: {why or 'would do'}"
        print(line)


def main(numbers):
    OUT.mkdir(parents=True, exist_ok=True)
    for number, (name, t, count) in enumerate(SPECS, start=1):
        if numbers and number not in numbers:
            continue
        tried = 0
        # Separate seed ranges, so no two maps share their first places.
        for seed in itertools.count(10**7 * number):
            points = place(random.Random(seed), count)
            if not points:
                continue
            tree = mst(points)
            tree_detour = max(detours(points, tree).values())
            g = greedy(points, t)
            # The cheap tests first.
            if tree_detour < t * MST_EXCESS or min(clearance(points, tree), clearance(points, g)) < CLEARANCE:
                continue
            tried += 1
            best = optimum(points, t, set(g))
            if accept(points, t, tree, tree_detour, g, best):
                continue
            if count <= 6:
                check = brute_force(points, t)
                assert check is not None and abs(check[0] - total(points, best)) < 1e-9, (name, seed)
            break
        opt = total(points, best)
        data = {
            "name": name,
            "t": t,
            "villages": [list(p) for p in points[:-1]],
            "castles": [list(points[-1])],
            "optimum": {"roads": [list(e) for e in best], "length": round(opt, 6)},
            "greedy": {"roads": [list(e) for e in g], "length": round(total(points, g), 6)},
            "mst": {
                "roads": [list(e) for e in tree],
                "length": round(total(points, tree), 6),
                "detour": round(tree_detour, 6),
            },
            "seed": seed,
            "method": "exact: CP-SAT (OR-Tools), a route within its budget per pair of places (scripts/roads/spanner.py)",
        }
        text = json.dumps(data, indent=2, ensure_ascii=False)
        # Points and roads on one line each, as the other level files.
        text = re.sub(r"\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]", r"[\1, \2]", text)
        (OUT / f"{number}-{name}.json").write_text(text + "\n")
        print(
            f"{number}-{name}: {count} places, t {t}, seed {seed} ({tried} optima computed): optimum {opt:.3f} "
            f"({len(best)} roads), greedy {total(points, g):.3f} (+{100 * (total(points, g) / opt - 1):.1f} %), "
            f"tree {total(points, tree):.3f} with detours up to {tree_detour:.2f}"
        )


if __name__ == "__main__":
    if sys.argv[1:] == ["unity"]:
        unity()
    else:
        main({int(a) for a in sys.argv[1:]})
