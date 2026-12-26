"""Arrakis Vanguard — A* Routing Engine (Milestone M3).

Heapq-based A* pathfinding over the deterministic M1 desert grid.  Three
route plans with *bounded* detour/risk weights:

===================  ================  ======================================
plan                 risk_weight        behaviour
===================  ================  ======================================
``greedy``           0.0               shortest distance, ignores worm risk
``balanced``         1.5               moderate risk-avoidance detour
``safe``             4.0               strong risk-avoidance; pays detour to
                                      stay off high-risk (wormy) cells
===================  ================  ======================================

Design notes
------------
- **Movement**: 8-directional.  Orthogonal step cost 1.0, diagonal step cost
  sqrt(2).  Diagonal moves that would corner-cut two blocked cells are
  disallowed.
- **Admissible heuristic**: the octile distance to the goal scaled by the
  minimum possible step cost (1.0).  Because every weighted edge cost is
  >= its raw step length, the heuristic never overestimates — A* therefore
  returns the optimal path *for the chosen weighted cost* on every plan.
- **Bounded detour**: risk weights are fixed bounded constants
  (:data:`PLAN_RISK_WEIGHTS`), so detour relative to the straight-line path
  is structurally limited.  ``greedy`` is exactly the shortest path.
- **Metrics** match CONTRACT.md ``POST /api/route/plan``:
  ``{"plan", "path" ([[x, y], ...]), "distance", "risk_score", "water_cost"}``.
    - ``distance``   = sum of step lengths (sqrt(2) per diagonal).
    - ``risk_score`` = mean worm risk over the visited cells, in [0, 1].
    - ``water_cost`` = distance-scaled water draw with a terrain dryness
      factor: ``WATER_BASE * distance * (1 + WATER_TERRAIN_FACTOR * mean
      terrain on path)``.
- Honesty rule: all metrics are computed on synthetic simulator data.

Lane: ``feat/ml-routing`` — this file only.  Depends on ``simulator`` (M1);
optionally consumes a M2 ``WormRiskModel`` for risk scoring.
"""

from __future__ import annotations

import math
import heapq
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple, Union

import numpy as np

from simulator import SimulatedGrid

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

#: Supported route plans (SCHEMA / CONTRACT vocabulary).
PLANS: Tuple[str, ...] = ("greedy", "balanced", "safe")

#: Bounded risk weights per plan — the core "bounded detour/risk weights"
#: mechanism.  All values are finite constants so detour stays limited.
PLAN_RISK_WEIGHTS: Dict[str, float] = {
    "greedy": 0.0,   # pure shortest path
    "balanced": 1.5, # moderate risk avoidance
    "safe": 4.0,     # strong risk avoidance
}

#: A cell's worm risk at or above this is treated as "high risk" — the safe
#: plan applies an extra bounded penalty to enter such cells (still a cost,
#: never a hard block, so a path always exists unless cells are blocked).
HIGH_RISK_THRESHOLD: float = 0.75

#: Extra bounded penalty added to the weighted entry cost of high-risk cells
#: under the ``safe`` plan (0 under all other plans).
HIGH_RISK_PENALTY: float = 2.0

#: Water metric knobs (synthetic scaling, see module docstring).
WATER_BASE: float = 0.5          # liters per unit distance
WATER_TERRAIN_FACTOR: float = 0.5

#: 8-neighbor moves: (dx, dy, step_length).
_MOVES: Tuple[Tuple[int, int, float], ...] = (
    (-1, 0, 1.0),
    (1, 0, 1.0),
    (0, -1, 1.0),
    (0, 1, 1.0),
    (-1, -1, math.sqrt(2.0)),
    (-1, 1, math.sqrt(2.0)),
    (1, -1, math.sqrt(2.0)),
    (1, 1, math.sqrt(2.0)),
)

Point = Tuple[int, int]


class RouteNotPossibleError(RuntimeError):
    """Raised when no legal path exists between start and goal."""


# ---------------------------------------------------------------------------
# Heuristic
# ---------------------------------------------------------------------------

def octile_distance(a: Point, b: Point) -> float:
    """Octile heuristic: cost of moving between two cells on an open
    8-directional grid with orthogonal cost 1.0 and diagonal cost sqrt(2).

    Admissible and consistent for the base movement cost, and therefore for
    any weighted edge cost that is >= the raw step length.
    """
    dx = abs(a[0] - b[0])
    dy = abs(a[1] - b[1])
    return max(dx, dy) + (math.sqrt(2.0) - 1.0) * min(dx, dy)


# ---------------------------------------------------------------------------
# A* core
# ---------------------------------------------------------------------------

def _astar(
    grid: SimulatedGrid,
    start: Point,
    goal: Point,
    *,
    risk_weight: float,
    risk: Optional[np.ndarray] = None,
    blocked: frozenset = frozenset(),
    high_risk_penalty: float = 0.0,
) -> Optional[List[Point]]:
    """Heapq A* over the grid.  Returns the optimal path (list of (x, y)
    cells, start to goal inclusive) for the weighted cost, or ``None`` if
    no path exists.

    Edge cost to enter cell ``n``:  ``step_length * (1 + risk_weight *
    risk[n])`` (+ ``step_length * high_risk_penalty`` when entering a
    high-risk cell under the safe plan).  Heuristic: octile distance (factor
    1.0), admissible for every configuration used here.
    """
    n = grid.grid_size
    if risk is None:
        risk = grid.worm_risk

    def in_bounds(p: Point) -> bool:
        return 0 <= p[0] < n and 0 <= p[1] < n

    if not in_bounds(start) or not in_bounds(goal):
        raise ValueError(f"start/goal must be inside the {n}x{n} grid")
    if start in blocked:
        raise ValueError("start cell is blocked")
    if goal in blocked:
        raise ValueError("goal cell is blocked")

    if start == goal:
        return [start]

    g: Dict[Point, float] = {start: 0.0}
    came_from: Dict[Point, Point] = {}
    h0 = octile_distance(start, goal)
    tie = 0
    open_heap: List[Tuple[float, int, Point, float]] = [(h0, tie, start, h0)]
    closed: set = set()

    while open_heap:
        f, _, cur, gcur = heapq.heappop(open_heap)
        if cur in closed:
            continue
        closed.add(cur)

        if cur == goal:
            path: List[Point] = [cur]
            while cur != start:
                cur = came_from[cur]
                path.append(cur)
            path.reverse()
            return path

        cx, cy = cur
        for dx, dy, step_len in _MOVES:
            nx, ny = cx + dx, cy + dy
            if not (0 <= nx < n and 0 <= ny < n):
                continue
            neighbor: Point = (nx, ny)
            if neighbor in blocked:
                continue
            # No corner-cutting: a diagonal is illegal when both orthogonal
            # neighbours of the target are blocked.
            if dx != 0 and dy != 0:
                if (cx + dx, cy) in blocked and (cx, cy + dy) in blocked:
                    continue

            r = float(risk[ny, nx])
            entry = step_len * (1.0 + risk_weight * r)
            if high_risk_penalty and r >= HIGH_RISK_THRESHOLD:
                entry += step_len * high_risk_penalty
            new_g = gcur + entry
            if new_g < g.get(neighbor, math.inf):
                g[neighbor] = new_g
                came_from[neighbor] = cur
                h = octile_distance(neighbor, goal)  # admissible (factor 1.0)
                tie += 1
                heapq.heappush(open_heap, (new_g + h, tie, neighbor, new_g))

    return None


# ---------------------------------------------------------------------------
# Public planning API
# ---------------------------------------------------------------------------

def _check_coords(grid: SimulatedGrid, start: Sequence[int], goal: Sequence[int]) -> Tuple[Point, Point]:
    if len(start) != 2 or len(goal) != 2:
        raise ValueError("start/goal must be [x, y] pairs")
    s, gl = (int(start[0]), int(start[1])), (int(goal[0]), int(goal[1]))
    n = grid.grid_size
    for name, p in (("start", s), ("goal", gl)):
        if not (0 <= p[0] < n and 0 <= p[1] < n):
            raise ValueError(f"{name} {p} is outside the {n}x{n} grid")
    return s, gl


def plan_route(
    grid: SimulatedGrid,
    plan: str = "balanced",
    start: Sequence[int] = (0, 0),
    goal: Sequence[int] = None,
    *,
    harvest_intensity: Optional[float] = None,
    risk_model=None,
    blocked_cells: Iterable[Sequence[int]] = (),
    decimals: int = 2,
) -> Dict[str, Any]:
    """Plan a route and return the CONTRACT.md ``/api/route/plan`` shape.

    Parameters
    ----------
    grid:             a M1 ``SimulatedGrid`` (worm_risk already encodes the
                     grid's own ``harvest_intensity``).
    plan:             one of :data:`PLANS`.
    start, goal:      ``[x, y]`` cells.  ``goal`` defaults to the far corner
                     ``[grid_size-1, grid_size-1]``.
    harvest_intensity: if given and ``risk_model`` is provided, risk scores
                      are recomputed as ``risk_model.predict_cells(grid,
                      harvest_intensity)`` so the route reacts to a harvest
                      dial different from the grid's.
    risk_model:       optional M2 ``WormRiskModel``; without it the grid's
                      own ``worm_risk`` field is used.
    blocked_cells:    optional cells the path must not enter.
    decimals:         rounding for the numeric metrics.

    Returns
    -------
    dict with exactly the contract keys::

        {"plan": "balanced", "path": [[x, y], ...],
         "distance": 28.4, "risk_score": 0.34, "water_cost": 14.2}

    Raises ``ValueError`` for unknown plans / out-of-bounds endpoints and
    :class:`RouteNotPossibleError` when no legal path exists.
    """
    if plan not in PLAN_RISK_WEIGHTS:
        raise ValueError(f"Unknown plan {plan!r}; expected one of {list(PLANS)}")

    n = grid.grid_size
    if goal is None:
        goal = (n - 1, n - 1)  # default: far corner
    s, gl = _check_coords(grid, start, goal)

    risk: Optional[np.ndarray] = None
    if risk_model is not None and harvest_intensity is not None:
        risk = np.asarray(risk_model.predict_cells(grid, float(harvest_intensity)))

    blocked = frozenset((int(x), int(y)) for x, y in blocked_cells)

    weight = PLAN_RISK_WEIGHTS[plan]
    penalty = HIGH_RISK_PENALTY if plan == "safe" else 0.0

    path = _astar(
        grid, s, gl,
        risk_weight=weight,
        risk=risk,
        blocked=blocked,
        high_risk_penalty=penalty,
    )
    if path is None:
        raise RouteNotPossibleError(
            f"No legal path for plan {plan!r} from {s} to {gl} "
            f"({len(blocked)} blocked cells)"
        )

    return _route_metrics(plan, path, grid, risk, decimals=decimals)


def _route_metrics(plan: str, path: Sequence[Point], grid: SimulatedGrid,
                   risk: Optional[np.ndarray], decimals: int = 2) -> Dict[str, Any]:
    """Compute the CONTRACT.md metrics for a planned path."""
    n = grid.grid_size
    dist = 0.0
    risk_sum = 0.0
    terrain_sum = 0.0
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        dist += math.hypot(x1 - x0, y1 - y0)
    for x, y in path:
        r = grid.worm_risk[y, x] if risk is None else risk[y, x]
        risk_sum += float(r)
        terrain_sum += float(grid.terrain[y, x])

    m = len(path)
    mean_risk = risk_sum / m
    mean_terrain = terrain_sum / m
    water_cost = WATER_BASE * dist * (1.0 + WATER_TERRAIN_FACTOR * mean_terrain)

    return {
        "plan": plan,
        "path": [[int(x), int(y)] for x, y in path],
        "distance": round(float(dist), decimals),
        "risk_score": round(float(mean_risk), decimals),
        "water_cost": round(float(water_cost), decimals),
    }


def plan_all(grid: SimulatedGrid, start: Sequence[int] = (0, 0),
             goal: Sequence[int] = None, **kwargs) -> Dict[str, Dict[str, Any]]:
    """Plan all three routes at once: ``{plan: route_metrics}``."""
    return {plan: plan_route(grid, plan, start, goal, **kwargs) for plan in PLANS}


def verify_path(path: Sequence[Sequence[int]], start: Sequence[int],
                goal: Sequence[int], blocked: Iterable[Sequence[int]] = ()) -> bool:
    """Validate a path: correct endpoints, legal consecutive 8-neighbour
    steps, no blocked cells.  Cell elements may be lists or tuples.
    Useful for M4 tests."""
    cells = [tuple(p) for p in path]
    start_t, goal_t = tuple(start), tuple(goal)
    if not cells or cells[0] != start_t or cells[-1] != goal_t:
        return False
    blocked = [tuple(b) for b in blocked]
    for p in cells:
        if p in blocked:
            return False
    for a, b in zip(cells, cells[1:]):
        dx, dy = abs(b[0] - a[0]), abs(b[1] - a[1])
        if not (dx <= 1 and dy <= 1 and (dx or dy)):
            return False
    return True


__all__ = [
    "PLANS",
    "PLAN_RISK_WEIGHTS",
    "HIGH_RISK_THRESHOLD",
    "HIGH_RISK_PENALTY",
    "WATER_BASE",
    "WATER_TERRAIN_FACTOR",
    "RouteNotPossibleError",
    "octile_distance",
    "plan_route",
    "plan_all",
    "verify_path",
]


# ---------------------------------------------------------------------------
# Demo / self-check entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":  # pragma: no cover - manual demo
    import json

    from simulator import PRESETS, generate_grid

    for preset in PRESETS:
        g = generate_grid(preset, harvest_intensity=0.6)
        routes = plan_all(g, (0, 0), (19, 19))
        print(f"== preset={preset} ==", )
        for plan in PLANS:
            r = routes[plan]
            print(f"  {plan:8s} dist={r['distance']:>6.2f}  risk={r['risk_score']:.3f}  "
                  f"water={r['water_cost']:>6.2f}  steps={len(r['path'])}")
        # invariants
        for plan in PLANS:
            r = routes[plan]
            assert verify_path(tuple(r["path"]), (0, 0), (19, 19))
            assert r["path"][0] == [0, 0] and r["path"][-1] == [19, 19]
        d = {p: routes[p]["distance"] for p in PLANS}
        assert d["greedy"] <= d["balanced"] <= d["safe"] + 1e-9, d
        risk = {p: routes[p]["risk_score"] for p in PLANS}
        assert risk["safe"] <= risk["greedy"], risk

    # M2 integration: risk-aware route reacts to harvest
    from ml_models import train_worm_risk_model

    model, _, _ = train_worm_risk_model(n_estimators=64)
    g = generate_grid("worm_surge", harvest_intensity=0.0)
    lo = plan_route(g, "balanced", (0, 0), (19, 19),
                    risk_model=model, harvest_intensity=0.1)
    hi = plan_route(g, "balanced", (0, 0), (19, 19),
                    risk_model=model, harvest_intensity=0.9)
    assert hi["risk_score"] > lo["risk_score"], (lo["risk_score"], hi["risk_score"])

    print(json.dumps(routes["balanced"], indent=2)[:400])
    print("\nM3 self-check passed: all plans, presets, invariants, M2 integration.")
