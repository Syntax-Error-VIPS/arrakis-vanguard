"""Arrakis Vanguard — Engine Verification Suite (Milestone M4).

Covers the M1-M3 engine modules across their full matrix:

* **M1 simulator** — all three presets, deterministic grids, the
  contract cell schema, cistern burn series, input validation.
* **M2 ML models** — Random-Forest worm-risk quality + explicit
  ``harvest_intensity`` sensitivity, water-runway forecasting with
  zero-burn guards and non-negative clamping.
* **M3 routing** — all three route plans on all three presets,
  A* correctness (greedy = optimal shortest path), bounded detours,
  blocked-cell edge cases, M2->M3 integration, determinism.
* **Output schema compliance** — the exact response shapes from
  CONTRACT.md:

  ============================  ================================================
  contract endpoint             engine source verified here
  ============================  ================================================
  ``GET /api/grid/risk``       ``SimulatedGrid.cells()`` (x, y, worm_risk,
                                spice_density)
  ``POST /api/route/plan``     ``routing.plan_route()`` (plan, path, distance,
                                risk_score, water_cost)
  ``GET /api/water/forecast``  ``ml_models.forecast_water_runway()``
                                (cistern_liters, burn_rate, days_left, status)
  ============================  ================================================

  ``POST /api/simulate/harvest`` and the delivery endpoints are DB-backed and
  assembled by the API lane; this suite only verifies the deterministic engine
  outputs that feed them (per the TEAM_LANES split).

Run it either way:

    python -m pytest backend/tests/test_engine.py -v     # if pytest is installed
    python backend/tests/test_engine.py                  # built-in runner

Honesty rule (ARCHITECTURE.md): all figures are synthetic — the models are
trained on simulator telemetry, and the tests assert behaviour, not
real-world validity.
"""

from __future__ import annotations

import os
import sys

# Put the backend/ directory on sys.path so the suite runs from anywhere
# (repo root, backend/, or directly) without a package __init__ in the lane.
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

import numpy as np

import ml_models as M
from ml_models import (
    DAY_CAP,
    WaterRunwayForecaster,
    WormRiskModel,
    forecast_water_runway,
    rolling_smooth,
    train_worm_risk_model,
)
from routing import (
    PLANS,
    PLAN_RISK_WEIGHTS,
    RouteNotPossibleError,
    octile_distance,
    plan_all,
    plan_route,
    verify_path,
)
from simulator import (
    PRESETS,
    SimulatedGrid,
    generate_grid,
    list_presets,
)

# ---------------------------------------------------------------------------
# Shared, lazily trained model (M2) — trained once for the whole suite.
# ---------------------------------------------------------------------------

_MODEL_CACHE: dict = {}


def _shared_worm_model() -> WormRiskModel:
    if "model" not in _MODEL_CACHE:
        _MODEL_CACHE["model"] = train_worm_risk_model(n_estimators=200)[0]
    return _MODEL_CACHE["model"]


# Contract key sets (exact, from CONTRACT.md).
GRID_CELL_KEYS = {"x", "y", "worm_risk", "spice_density"}
ROUTE_KEYS = {"plan", "path", "distance", "risk_score", "water_cost"}
WATER_KEYS = {"cistern_liters", "burn_rate", "days_left", "status"}
WATER_STATUS_VALUES = {"ok", "warning", "critical"}

SEED = 742
HARVEST = 0.6


# ===========================================================================
# M1 — simulator
# ===========================================================================

def test_presets_match_contract() -> None:
    assert list_presets() == list(PRESETS) == ["normal", "worm_surge", "sabotage"]
    for p in PRESETS:
        g = generate_grid(p, seed=SEED, harvest_intensity=HARVEST)
        assert isinstance(g, SimulatedGrid)
        assert g.preset == p


def test_default_grid_20x20_and_coords() -> None:
    g = generate_grid("normal")
    assert g.grid_size == 20
    for arr in (g.seismic, g.terrain, g.spice_density, g.worm_risk):
        assert arr.shape == (20, 20)
    cells = g.cells()
    assert len(cells) == 400
    coords = {(c["x"], c["y"]) for c in cells}
    assert coords == {(x, y) for x in range(20) for y in range(20)}


def test_cell_contract_schema() -> None:
    for p in PRESETS:
        g = generate_grid(p, seed=SEED, harvest_intensity=HARVEST)
        for c in g.cells():
            assert set(c.keys()) == GRID_CELL_KEYS, c.keys()
            assert isinstance(c["x"], int) and isinstance(c["y"], int)
            assert 0.0 <= c["worm_risk"] <= 1.0
            assert 0.0 <= c["spice_density"] <= 1.0


def test_grid_determinism() -> None:
    for p in PRESETS:
        for hi in (0.0, 0.6, 1.0):
            a = generate_grid(p, seed=123, harvest_intensity=hi)
            b = generate_grid(p, seed=123, harvest_intensity=hi)
            for f in ("seismic", "terrain", "spice_density", "worm_risk"):
                assert np.array_equal(a.feature(f), b.feature(f)), (p, hi, f)
            assert np.array_equal(a.cistern_burn, b.cistern_burn), p


def test_seed_sensitivity() -> None:
    assert not np.array_equal(
        generate_grid("normal", seed=1).worm_risk,
        generate_grid("normal", seed=2).worm_risk,
    )


def test_spatial_fields_stable_under_harvest() -> None:
    lo = generate_grid("worm_surge", seed=99, harvest_intensity=0.0)
    hi = generate_grid("worm_surge", seed=99, harvest_intensity=1.0)
    for f in ("seismic", "terrain", "spice_density"):
        assert np.array_equal(lo.feature(f), hi.feature(f)), f


def test_worm_risk_monotonic_in_harvest() -> None:
    means = [
        generate_grid("normal", seed=5, harvest_intensity=float(h)).worm_risk.mean()
        for h in np.linspace(0.0, 1.0, 11)
    ]
    assert all(b > a for a, b in zip(means, means[1:])), means


def test_cistern_burn_series_properties() -> None:
    g = generate_grid("sabotage", seed=42, harvest_intensity=0.8, horizon=60)
    s = g.burn_series()
    assert s.name == "cistern_burn"
    assert len(s) == 60
    assert (s >= 0.0).all(), "burn series must be non-negative"
    assert abs(g.burn_rate() - float(s.mean())) < 1e-9
    # heavier harvest burns faster
    assert (
        generate_grid("normal", harvest_intensity=1.0).burn_rate()
        > generate_grid("normal", harvest_intensity=0.0).burn_rate()
    )


def test_preset_risk_ordering() -> None:
    base = generate_grid("normal", seed=SEED, harvest_intensity=HARVEST).worm_risk.mean()
    surge = generate_grid("worm_surge", seed=SEED, harvest_intensity=HARVEST).worm_risk.mean()
    sab = generate_grid("sabotage", seed=SEED, harvest_intensity=HARVEST).worm_risk.mean()
    assert surge > base, (surge, base)
    assert sab > base, (sab, base)


def test_grid_input_validation() -> None:
    for bad in ("evil", "", None):
        try:
            generate_grid(bad)
            raise AssertionError(f"bad preset {bad!r} accepted")
        except ValueError:
            pass
    for bad in (1, 0, -3):
        try:
            generate_grid(grid_size=bad)
            raise AssertionError(f"bad grid_size {bad} accepted")
        except ValueError:
            pass
    for bad in (-0.1, 1.1):
        try:
            generate_grid(harvest_intensity=bad)
            raise AssertionError(f"bad harvest {bad} accepted")
        except ValueError:
            pass
    try:
        generate_grid(horizon=0)
        raise AssertionError("horizon=0 accepted")
    except ValueError:
        pass


def test_cells_full_and_dataframe() -> None:
    g = generate_grid("normal", grid_size=60)
    full = g.cells_full()
    assert len(full) == 3600
    assert set(full[0].keys()) == {"x", "y", "seismic", "terrain", "spice_density", "worm_risk"}
    df = g.as_dataframe()
    assert list(df.columns) == [
        "x", "y", "seismic", "terrain", "spice_density", "worm_risk", "cistern_burn_mean"
    ]
    assert df.shape == (3600, 7)


def test_unknown_feature_raises() -> None:
    g = generate_grid("normal")
    try:
        g.feature("bogus")
        raise AssertionError("unknown feature accepted")
    except KeyError:
        pass


# ===========================================================================
# M2 — worm-risk model
# ===========================================================================

def test_training_set_deterministic() -> None:
    d1 = M.build_worm_training_set()
    d2 = M.build_worm_training_set()
    assert d1.equals(d2)
    assert len(d1) == 3 * 6 * 400  # presets x harvest levels x cells
    assert list(d1.columns) == list(M.WORM_FEATURES) + ["worm_risk"]
    assert 0.0 <= d1["worm_risk"].min() and d1["worm_risk"].max() <= 1.0


def test_worm_model_quality_and_harvest_feature() -> None:
    model, data, report = train_worm_risk_model()
    assert model.is_fitted
    assert report["r2"] > 0.95, report["r2"]
    # harvest_intensity is explicitly a model feature with real attention
    assert report["harvest_importance"] > 0.05, report["harvest_importance"]
    assert abs(sum(report["feature_importances"].values()) - 1.0) < 1e-6
    assert "synthetic" in report["data_label"]
    assert set(report["feature_importances"].keys()) == set(M.WORM_FEATURES)


def test_predict_cells_range() -> None:
    model = _shared_worm_model()
    g = generate_grid("normal", harvest_intensity=0.0)
    scores = model.predict_cells(g, 0.5)
    assert scores.shape == (20, 20)
    assert (scores >= 0.0).all() and (scores <= 1.0).all()


def test_predict_cells_harvest_sensitivity() -> None:
    model = _shared_worm_model()
    g = generate_grid("worm_surge", harvest_intensity=0.0)
    means = [float(model.predict_cells(g, float(h)).mean()) for h in np.linspace(0, 1, 7)]
    assert all(b >= a for a, b in zip(means, means[1:])), means
    assert means[-1] > means[0], means


def test_worm_model_determinism() -> None:
    m1 = _shared_worm_model()
    m2 = train_worm_risk_model(n_estimators=200)[0]
    g = generate_grid("normal")
    assert np.array_equal(m1.predict_cells(g, 0.6), m2.predict_cells(g, 0.6))


def test_unfitted_model_raises() -> None:
    X = np.zeros((4, len(M.WORM_FEATURES)))
    for cls in (WormRiskModel,):
        try:
            cls().predict(X)
            raise AssertionError("unfitted predict accepted")
        except RuntimeError:
            pass
    try:
        _shared_worm_model().predict_cells(generate_grid("normal"), 1.5)
        raise AssertionError("harvest>1 accepted")
    except ValueError:
        pass


# ===========================================================================
# M2 — water-runway forecasting
# ===========================================================================

def test_forecast_contract_schema() -> None:
    out = forecast_water_runway(1200, 180)
    assert set(out.keys()) == WATER_KEYS, out.keys()
    assert out["cistern_liters"] == 1200.0
    assert out["burn_rate"] == 180.0
    assert out["status"] in WATER_STATUS_VALUES


def test_forecast_contract_example() -> None:
    # CONTRACT.md example: cistern 1200 @ burn 180 -> ~6.4 days, "warning".
    # The exact ratio is 6.67; the engine reports 6.7 with status "warning".
    out = forecast_water_runway(1200, 180)
    assert out["status"] == "warning"
    assert abs(out["days_left"] - 1200 / 180) < 0.5


def test_forecast_zero_burn_guard() -> None:
    out = forecast_water_runway(1200, 0)
    assert out["days_left"] == DAY_CAP  # no depletion -> capped "infinite"
    assert out["status"] == "ok"


def test_forecast_empty_cistern() -> None:
    out = forecast_water_runway(0, 180)
    assert out["days_left"] == 0.0
    assert out["status"] == "critical"


def test_forecast_status_thresholds() -> None:
    assert forecast_water_runway(100, 50)["status"] == "critical"  # 2.0 days
    assert forecast_water_runway(500, 50)["status"] == "warning"   # 10.0 days
    assert forecast_water_runway(1000, 20)["status"] == "ok"       # 50.0 days


def test_forecast_nonnegative_clamp() -> None:
    for cistern, burn in ((100, 300), (5, 100), (0, 0)):
        assert forecast_water_runway(cistern, burn)["days_left"] >= 0.0


def test_forecast_negative_inputs_raise() -> None:
    for args in ((-5, 10), (10, -1)):
        try:
            forecast_water_runway(*args)
            raise AssertionError(f"negative input {args} accepted")
        except ValueError:
            pass


def test_rolling_smooth_edges() -> None:
    s = rolling_smooth([1, 2, 3, 4, 5], 3)
    assert s.shape == (5,)
    assert s[0] == 1.0            # min_periods=1 -> first value unchanged
    assert abs(s[-1] - 4.0) < 1e-9  # trailing mean of (3, 4, 5)
    assert np.array_equal(rolling_smooth([5.0], 1), [5.0])


def test_forecaster_guards() -> None:
    # depleting history -> finite positive runway
    fc = WaterRunwayForecaster(smooth_window=3).fit([100, 95, 90, 85, 80, 75, 70])
    assert np.isfinite(fc.days_left()) and fc.days_left() > 0
    # zero-burn guard: flat -> infinite
    assert WaterRunwayForecaster().fit([100, 100, 100, 100]).days_left() == float("inf")
    # already empty (raw last observation = 0) -> 0.0
    assert WaterRunwayForecaster().fit([50, 25, 0, 0, 0]).days_left() == 0.0
    # unfitted -> RuntimeError
    try:
        WaterRunwayForecaster().days_left()
        raise AssertionError("unfitted days_left accepted")
    except RuntimeError:
        pass
    # fit validation
    for bad in ([], [5.0], [-1, 0.5, 0.4]):
        try:
            WaterRunwayForecaster().fit(bad)
            raise AssertionError(f"bad level history {bad} accepted")
        except ValueError:
            pass
    try:
        WaterRunwayForecaster(smooth_window=0)
        raise AssertionError("smooth_window=0 accepted")
    except ValueError:
        pass


# ===========================================================================
# M3 — routing
# ===========================================================================

def test_plans_match_contract() -> None:
    assert list(PLANS) == ["greedy", "balanced", "safe"]
    assert set(PLAN_RISK_WEIGHTS.keys()) == set(PLANS)
    assert PLAN_RISK_WEIGHTS["greedy"] == 0.0
    assert PLAN_RISK_WEIGHTS["balanced"] < PLAN_RISK_WEIGHTS["safe"]


def test_route_contract_schema() -> None:
    g = generate_grid("normal", seed=SEED, harvest_intensity=HARVEST)
    for plan in PLANS:
        r = plan_route(g, plan, (0, 0), (19, 19))
        assert set(r.keys()) == ROUTE_KEYS, r.keys()
        assert r["plan"] == plan
        assert r["path"][0] == [0, 0] and r["path"][-1] == [19, 19]
        for cell in r["path"]:
            assert isinstance(cell, list) and len(cell) == 2
            assert 0 <= cell[0] <= 19 and 0 <= cell[1] <= 19
        assert r["distance"] > 0.0
        assert 0.0 <= r["risk_score"] <= 1.0
        assert r["water_cost"] >= 0.0
        assert verify_path(r["path"], [0, 0], [19, 19])


def test_all_plans_all_presets() -> None:
    for preset in PRESETS:
        g = generate_grid(preset, seed=SEED, harvest_intensity=HARVEST)
        routes = plan_all(g, (0, 0), (19, 19))
        assert set(routes.keys()) == set(PLANS)
        for plan, r in routes.items():
            assert r["plan"] == plan
            assert verify_path(r["path"], [0, 0], [19, 19]), (preset, plan)
            assert 0.0 <= r["risk_score"] <= 1.0
            assert r["distance"] > 0.0


def test_greedy_is_shortest_path() -> None:
    g = generate_grid("normal", seed=SEED, harvest_intensity=HARVEST)
    r = plan_route(g, "greedy", (0, 0), (19, 19), decimals=6)
    lower_bound = octile_distance((0, 0), (19, 19))
    assert abs(r["distance"] - lower_bound) < 1e-6, (r["distance"], lower_bound)


def test_bounded_detour_ordering() -> None:
    for preset in PRESETS:
        g = generate_grid(preset, seed=SEED, harvest_intensity=HARVEST)
        routes = plan_all(g, (0, 0), (19, 19))
        d = {p: routes[p]["distance"] for p in PLANS}
        assert d["greedy"] <= d["balanced"] <= d["safe"] + 1e-9, (preset, d)
        assert d["safe"] - d["greedy"] < 10.0, (preset, d)  # detour is bounded


def test_safe_plan_avoids_risk() -> None:
    g = generate_grid("worm_surge", seed=SEED, harvest_intensity=1.0)
    greedy = plan_route(g, "greedy", (0, 0), (19, 19))
    safe = plan_route(g, "safe", (0, 0), (19, 19))
    assert safe["risk_score"] <= greedy["risk_score"] + 1e-9
    assert safe["distance"] >= greedy["distance"]


def test_start_equals_goal() -> None:
    g = generate_grid("normal")
    r = plan_route(g, "balanced", (5, 5), (5, 5))
    assert r["path"] == [[5, 5]]
    assert r["distance"] == 0.0
    assert abs(r["risk_score"] - float(g.worm_risk[5, 5])) < 0.01


def test_routing_input_validation() -> None:
    g = generate_grid("normal")
    bad_calls = [
        dict(plan="turbo", start=(0, 0), goal=(19, 19)),    # unknown plan
        dict(plan="greedy", start=(0, 0), goal=(25, 25)),    # out of bounds
        dict(plan="greedy", start=(0, 0), goal=(1,)),         # wrong shape
        dict(plan="greedy", start=(-1, 0), goal=(19, 19)),   # negative coord
    ]
    for kwargs in bad_calls:
        try:
            plan_route(g, **kwargs)
            raise AssertionError(f"bad input {kwargs} accepted")
        except ValueError:
            pass


def test_blocked_detour_through_gap() -> None:
    g = generate_grid("normal")
    wall = [(9, y) for y in range(1, 19)]  # full wall x=9, gap at y=0
    r = plan_route(g, "greedy", (0, 0), (19, 19), blocked_cells=wall)
    assert verify_path(r["path"], [0, 0], [19, 19], blocked=wall)
    assert (9, 0) in [(x, y) for x, y in r["path"]]          # went through the gap
    assert not any((x, y) in wall for x, y in r["path"])      # never on the wall
    # detouring costs distance: strictly longer than the open-grid optimum
    open_ = plan_route(g, "greedy", (0, 0), (19, 19), decimals=6)
    assert r["distance"] > open_["distance"]


def test_blocked_start_raises() -> None:
    g = generate_grid("normal")
    try:
        plan_route(g, "greedy", (0, 0), (19, 19), blocked_cells=[(0, 0)])
        raise AssertionError("blocked start accepted")
    except ValueError:
        pass


def test_sealed_goal_raises() -> None:
    g = generate_grid("normal")
    neighbours = [(18, 19), (19, 18), (18, 18)]  # all legal entries to (19,19)
    try:
        plan_route(g, "greedy", (0, 0), (19, 19), blocked_cells=neighbours)
        raise AssertionError("sealed goal accepted")
    except RouteNotPossibleError:
        pass


def test_verify_path_detects_invalid_paths() -> None:
    # legal
    assert verify_path([(0, 0), (1, 0), (1, 1), (2, 1)], (0, 0), (2, 1))
    # wrong endpoints
    assert not verify_path([(0, 0), (1, 0)], (0, 0), (1, 1))
    # illegal jump (dx = 2)
    assert not verify_path([(0, 0), (2, 0)], (0, 0), (2, 0))
    # empty
    assert not verify_path([], (0, 0), (19, 19))
    # visits a blocked cell
    assert not verify_path([(0, 0), (0, 1), (0, 2)], (0, 0), (0, 2), blocked=[(0, 1)])


def test_routing_determinism() -> None:
    g = generate_grid("sabotage", seed=SEED, harvest_intensity=HARVEST)
    a = plan_route(g, "safe", (0, 0), (19, 19))
    b = plan_route(g, "safe", (0, 0), (19, 19))
    assert a == b


def test_risk_model_integration_harvest_sensitivity() -> None:
    model = _shared_worm_model()
    g = generate_grid("worm_surge", harvest_intensity=0.0)
    lo = plan_route(g, "balanced", (0, 0), (19, 19), risk_model=model, harvest_intensity=0.1)
    hi = plan_route(g, "balanced", (0, 0), (19, 19), risk_model=model, harvest_intensity=0.9)
    assert hi["risk_score"] > lo["risk_score"], (lo["risk_score"], hi["risk_score"])


def test_default_goal_is_far_corner() -> None:
    g = generate_grid("normal")
    r = plan_route(g, "greedy", (0, 0))  # goal omitted
    assert r["path"][-1] == [19, 19]


# ===========================================================================
# End-to-end pipeline (M1 -> M2 -> M3)
# ===========================================================================

def test_end_to_end_determinism() -> None:
    def run() -> dict:
        g = generate_grid("worm_surge", seed=SEED, harvest_intensity=HARVEST)
        model = _shared_worm_model()
        return {
            p: plan_route(g, p, (0, 0), (19, 19), risk_model=model,
                          harvest_intensity=HARVEST)
            for p in PLANS
        }

    assert run() == run()


def test_contract_output_schemas() -> None:
    g = generate_grid("normal", seed=SEED, harvest_intensity=HARVEST)
    # grid/risk cell shape
    c = g.cells()[0]
    assert set(c.keys()) == GRID_CELL_KEYS
    # route/plan shape
    r = plan_route(g, "balanced", (0, 0), (19, 19))
    assert set(r.keys()) == ROUTE_KEYS
    # water/forecast shape + status vocabulary
    for out in (forecast_water_runway(1200, 180), forecast_water_runway(1200, 0),
                forecast_water_runway(0, 180)):
        assert set(out.keys()) == WATER_KEYS
        assert out["status"] in WATER_STATUS_VALUES


# ===========================================================================
# Built-in runner (no pytest required)
# ===========================================================================

if __name__ == "__main__":
    import time

    tests = [fn for name, fn in sorted(vars().items(), key=lambda kv: kv[0])
             if name.startswith("test_") and callable(fn)]
    passed, failed = 0, []
    t0 = time.time()
    for fn in tests:
        start = time.time()
        try:
            fn()
            passed += 1
            print(f"  PASS {fn.__name__} ({time.time() - start:.2f}s)")
        except Exception as exc:  # noqa: BLE001 - report any failure
            failed.append((fn.__name__, exc))
            print(f"  FAIL {fn.__name__}: {type(exc).__name__}: {exc}")
    print(f"\n{passed}/{len(tests)} engine tests passed in {time.time() - t0:.1f}s")
    if failed:
        print("Failures:")
        for name, exc in failed:
            print(f"  - {name}: {exc}")
        sys.exit(1)
    print("ALL ENGINE TESTS PASSED")
