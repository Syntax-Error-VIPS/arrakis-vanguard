"""Arrakis Vanguard — ML Models (Milestone M2).

Two deterministic scikit-learn models built on top of the M1 simulator:

1. :class:`WormRiskModel` — a ``RandomForestRegressor`` that scores per-cell
   worm risk.  It **explicitly consumes ``harvest_intensity``** as a feature
   alongside the spatial seismic / terrain / spice fields, so the model's risk
   output reacts to the harvest dial even between grid regenerations.

2. :class:`WaterRunwayForecaster` — a ``LinearRegression`` water-runway
   forecaster for cistern levels.  It applies **rolling smoothing** to the
   input series before fitting, has **zero-burn guards** (no meaningful
   drawdown -> "infinite" runway) and **non-negative clamping** of the
   predicted days-left.

Honesty rule (ARCHITECTURE.md): both models are trained on *synthetic*
simulator telemetry and must be labelled as such; neither claims to be a
real-world measurement.

Lane: ``feat/ml-routing`` — this file only.  Depends on ``simulator`` (M1).
"""

from __future__ import annotations

from typing import Dict, List, Optional, Sequence, Tuple, Union

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score

from simulator import PRESETS, SimulatedGrid, generate_grid

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

#: Feature vector for the worm-risk Random Forest.  ``harvest_intensity`` is a
#: global operating column (constant per grid), not a spatial field.
WORM_FEATURES: Tuple[str, ...] = (
    "seismic",
    "terrain",
    "spice_density",
    "harvest_intensity",
    "preset_code",
)

#: Integer encoding used for the one-shot "preset_code" feature.
PRESET_CODES: Dict[str, int] = {p: i for i, p in enumerate(PRESETS)}

#: Default harvest sweep used to build the training set — enough resolution to
#: make the harvest coupling learnable.
DEFAULT_HARVEST_LEVELS: Tuple[float, ...] = (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)

#: Water-runway status thresholds (days).  days_left <= critical -> "critical",
#: <= warning -> "warning", else -> "ok".
WATER_CRITICAL_DAYS: float = 5.0
WATER_WARNING_DAYS: float = 10.0

#: Sentinel "no depletion risk" runway (days) used in JSON-safe contract output.
DAY_CAP: float = 3650.0

#: Slope (liters/day) below which a cistern is considered to have zero burn.
ZERO_BURN_EPS: float = 1e-6


# ---------------------------------------------------------------------------
# Training data (deterministic, synthetic)
# ---------------------------------------------------------------------------

def build_worm_training_set(
    presets: Sequence[str] = PRESETS,
    harvest_levels: Sequence[float] = DEFAULT_HARVEST_LEVELS,
    *,
    seed: int = 742,
    grid_size: int = 20,
) -> pd.DataFrame:
    """Build the synthetic worm-risk training set from the M1 simulator.

    For every ``(preset, harvest_intensity)`` pair the deterministic grid is
    generated and one row per cell is emitted with the feature columns in
    :data:`WORM_FEATURES` plus the target ``worm_risk``.  The result is fully
    reproducible from ``(presets, harvest_levels, seed, grid_size)``.
    """
    rows: List[Dict[str, Union[int, float]]] = []
    for preset in presets:
        code = PRESET_CODES[preset]
        for harvest in harvest_levels:
            grid = generate_grid(preset, seed=seed, grid_size=grid_size,
                                 harvest_intensity=float(harvest))
            for y in range(grid.grid_size):
                for x in range(grid.grid_size):
                    rows.append(
                        {
                            "seismic": float(grid.seismic[y, x]),
                            "terrain": float(grid.terrain[y, x]),
                            "spice_density": float(grid.spice_density[y, x]),
                            "harvest_intensity": float(harvest),
                            "preset_code": code,
                            "worm_risk": float(grid.worm_risk[y, x]),
                        }
                    )
    return pd.DataFrame(rows, columns=[*WORM_FEATURES, "worm_risk"])


def _feature_matrix(grid: SimulatedGrid, harvest_intensity: float,
                    preset_code: int) -> np.ndarray:
    """Build the (n_cells, len(WORM_FEATURES)) matrix for one grid."""
    n = grid.grid_size * grid.grid_size
    X = np.empty((n, len(WORM_FEATURES)), dtype=float)
    X[:, 0] = grid.seismic.ravel()
    X[:, 1] = grid.terrain.ravel()
    X[:, 2] = grid.spice_density.ravel()
    X[:, 3] = harvest_intensity
    X[:, 4] = preset_code
    return X


# ---------------------------------------------------------------------------
# 1. Worm-risk Random Forest
# ---------------------------------------------------------------------------

class WormRiskModel:
    """Random-Forest worm-risk scorer.

    Trained on synthetic simulator data; feature ``harvest_intensity`` is
    always consumed explicitly so risk predictions respond to the harvest
    dial.  ``n_jobs=1`` by default so predictions are bit-deterministic
    across processes (M4 relies on this).
    """

    def __init__(self, n_estimators: int = 200, seed: int = 42,
                 n_jobs: int = 1, random_state_alias: Optional[int] = None) -> None:
        self._model = RandomForestRegressor(
            n_estimators=n_estimators,
            random_state=random_state_alias if random_state_alias is not None else seed,
            n_jobs=n_jobs,
        )
        self._seed = seed
        self._fitted = False

    # -- fitting -----------------------------------------------------------

    def fit(self, X: np.ndarray, y: np.ndarray) -> "WormRiskModel":
        """Fit the forest on feature matrix ``X`` and targets ``y``."""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float)
        self._model.fit(X, y)
        self._fitted = True
        return self

    @property
    def is_fitted(self) -> bool:
        return self._fitted

    # -- prediction ---------------------------------------------------------

    def predict(self, X: np.ndarray) -> np.ndarray:
        """Predict risk scores for a feature matrix (columns = WORM_FEATURES)."""
        if not self._fitted:
            raise RuntimeError("WormRiskModel.fit() must be called before predict()")
        return np.clip(self._model.predict(np.asarray(X, dtype=float)), 0.0, 1.0)

    def predict_cells(self, grid: SimulatedGrid, harvest_intensity: float,
                      preset_code: Optional[int] = None) -> np.ndarray:
        """Score every cell of ``grid`` at the given global harvest intensity.

        Returns a ``(grid_size, grid_size)`` array (y, x indexing) in [0, 1].
        ``harvest_intensity`` is consumed explicitly, alongside the grid's
        seismic / terrain / spice fields.
        """
        if not (0.0 <= harvest_intensity <= 1.0):
            raise ValueError("harvest_intensity must be within [0, 1]")
        code = PRESET_CODES[grid.preset] if preset_code is None else int(preset_code)
        X = _feature_matrix(grid, float(harvest_intensity), code)
        scores = self.predict(X)
        return scores.reshape(grid.grid_size, grid.grid_size)

    # -- diagnostics ---------------------------------------------------------

    def evaluate(self, X: np.ndarray, y: np.ndarray) -> Dict[str, float]:
        """Return goodness-of-fit metrics on a (validation) split."""
        X = np.asarray(X, dtype=float)
        y = np.asarray(y, dtype=float)
        pred = self.predict(X)
        return {
            "r2": float(r2_score(y, pred)),
            "rmse": float(np.sqrt(np.mean((y - pred) ** 2))),
            "mae": float(mean_absolute_error(y, pred)),
        }

    @property
    def feature_importances(self) -> Dict[str, float]:
        """Importance of each :data:`WORM_FEATURES` column (sums to ~1.0)."""
        imp = self._model.feature_importances_
        return {name: float(v) for name, v in zip(WORM_FEATURES, imp)}

    @property
    def harvest_importance(self) -> float:
        """How much of the model's attention the explicit harvest feature gets."""
        return self.feature_importances["harvest_intensity"]


def train_worm_risk_model(
    presets: Sequence[str] = PRESETS,
    harvest_levels: Sequence[float] = DEFAULT_HARVEST_LEVELS,
    *,
    seed: int = 742,
    grid_size: int = 20,
    n_estimators: int = 200,
    model_seed: int = 42,
    val_fraction: float = 0.2,
) -> Tuple[WormRiskModel, pd.DataFrame, Dict[str, Union[float, str]]]:
    """One-shot deterministic training convenience.

    Splits the synthetic dataset 80/20 (fixed seed), fits the forest, and
    returns ``(model, dataset, report)`` where ``report`` carries fit metrics
    and the honest "synthetic data" label.
    """
    data = build_worm_training_set(presets, harvest_levels, seed=seed,
                                   grid_size=grid_size)
    n_val = max(1, int(round(len(data) * val_fraction)))
    rng = np.random.default_rng(model_seed)
    perm = rng.permutation(len(data))
    val_idx, train_idx = perm[:n_val], perm[n_val:]

    X = data[list(WORM_FEATURES)].to_numpy()
    y = data["worm_risk"].to_numpy()

    model = WormRiskModel(n_estimators=n_estimators, seed=model_seed)
    model.fit(X[train_idx], y[train_idx])
    metrics = model.evaluate(X[val_idx], y[val_idx])
    report = {
        **metrics,
        "n_samples": int(len(data)),
        "harvest_importance": model.harvest_importance,
        "feature_importances": model.feature_importances,
        "data_label": "synthetic simulator telemetry (not real-world measurements)",
    }
    return model, data, report


# ---------------------------------------------------------------------------
# 2. Water-runway Linear Regression
# ---------------------------------------------------------------------------

def rolling_smooth(values: Sequence[float], window: int = 5) -> np.ndarray:
    """Trailing moving average with ``min_periods=1`` (edge-aligned).

    A window <= 1 returns the input unchanged.
    """
    s = pd.Series(np.asarray(values, dtype=float))
    window = max(1, int(window))
    if window == 1:
        return s.to_numpy(copy=True)
    return s.rolling(window, min_periods=1).mean().to_numpy()


class WaterRunwayForecaster:
    """LinearRegression water-runway forecaster with smoothing and guards.

    Fit on a cistern *level* history (liters, consecutive days).  The series
    is rolling-smoothed before fitting.  Predicted days-left is the
    intersection of the fitted trend with zero, **clamped to >= 0**, with a
    **zero-burn guard**: if the smoothed trend is not meaningfully depleting
    (slope >= -ZERO_BURN_EPS) or the current level is already <= 0, the
    runway is reported as ``inf`` (or ``0.0`` for the already-empty case).
    """

    def __init__(self, smooth_window: int = 5) -> None:
        if smooth_window < 1:
            raise ValueError("smooth_window must be >= 1")
        self.smooth_window = int(smooth_window)
        self._model = LinearRegression()
        self._fitted = False
        self._slope: float = 0.0
        self._intercept: float = 0.0
        self._last_level: float = 0.0
        self._raw_last_level: float = 0.0

    # -- fitting -----------------------------------------------------------

    def fit(self, level_history: Sequence[float]) -> "WaterRunwayForecaster":
        """Fit on cistern levels (liters) for days 0..n-1."""
        levels = np.asarray(level_history, dtype=float)
        if levels.ndim != 1 or levels.size < 2:
            raise ValueError("level_history must be a 1-D series with >= 2 points")
        if np.any(levels < 0.0):
            raise ValueError("level_history must be non-negative (liters)")

        smoothed = rolling_smooth(levels, self.smooth_window)
        t = np.arange(smoothed.size, dtype=float)
        self._model.fit(t[:, None], smoothed)
        self._slope = float(self._model.coef_[0])
        self._intercept = float(self._model.intercept_)
        self._last_level = float(smoothed[-1])
        self._raw_last_level = float(levels[-1])
        self._fitted = True
        return self

    @property
    def is_fitted(self) -> bool:
        return self._fitted

    @property
    def slope(self) -> float:
        """Smoothed trend in liters/day (negative while depleting)."""
        if not self._fitted:
            raise RuntimeError("WaterRunwayForecaster.fit() must be called first")
        return self._slope

    def days_left(self) -> float:
        """Runway in days from the last observation to the level hitting 0.

        - already-empty guard: the *raw* last observation is 0 (cistern is
          out of water now) -> ``0.0``
        - zero-burn guard: smoothed trend is not meaningfully depleting
          (slope >= -ZERO_BURN_EPS) -> ``inf``
        - otherwise the intersection of the smoothed trend with 0,
          clamped to ``>= 0``.
        """
        if not self._fitted:
            raise RuntimeError("WaterRunwayForecaster.fit() must be called first")
        if self._raw_last_level <= 0.0:  # already empty (raw, not smoothed)
            return 0.0
        if self._slope >= -ZERO_BURN_EPS:  # zero-burn guard
            return float("inf")
        days = -self._intercept / self._slope
        return max(0.0, float(days))


def forecast_water_runway(
    cistern_liters: float,
    burn_rate: float,
    *,
    smooth_window: int = 5,
    horizon_days: Optional[int] = None,
) -> Dict[str, Union[float, str]]:
    """Contract helper for ``GET /api/water/forecast``.

    Regresses the cistern's *burn-rate* series (a deterministic, near-constant
    series at ``burn_rate`` L/day, rolling-smoothed before fitting) with
    :class:`sklearn.linear_model.LinearRegression` and derives the runway as
    ``cistern_liters / estimated_burn_rate``.  Regressing the burn rate rather
    than a declining level series avoids the systematic ``(window-1)/2``-day
    lag a trailing rolling mean adds to a straight line, so the estimate stays
    honest (e.g. 1200 L @ 180 L/day -> ~6.7 days).  Noisy level *histories*
    belong in :class:`WaterRunwayForecaster` instead.

    Returns exactly the CONTRACT.md fields::

        {"cistern_liters": ..., "burn_rate": ..., "days_left": ..., "status": ...}

    Guards:
    - ``burn_rate <= 0`` (zero-burn guard) -> ``days_left = DAY_CAP``, "ok"
    - ``cistern_liters <= 0`` -> ``days_left = 0.0``, "critical"
    - ``days_left`` is clamped to ``[0, DAY_CAP]``.

    Status thresholds: <= :data:`WATER_CRITICAL_DAYS` -> "critical",
    <= :data:`WATER_WARNING_DAYS` -> "warning", else "ok".
    """
    if cistern_liters < 0.0 or burn_rate < 0.0:
        raise ValueError("cistern_liters and burn_rate must be non-negative")

    # -- guards -------------------------------------------------------------
    if cistern_liters <= 0.0:
        return {
            "cistern_liters": float(cistern_liters),
            "burn_rate": float(burn_rate),
            "days_left": 0.0,
            "status": "critical",
        }
    if burn_rate <= ZERO_BURN_EPS:  # zero-burn guard
        return {
            "cistern_liters": float(cistern_liters),
            "burn_rate": float(burn_rate),
            "days_left": DAY_CAP,
            "status": "ok",
        }

    # -- rolling-smoothed Linear Regression over the burn-rate series --------
    # Regressing the (near-constant) burn-rate series is accurate and avoids
    # the systematic (window-1)/2-day lag that a trailing rolling mean adds to
    # a straight line of *levels* (which would overstate the runway).  Noisy
    # level *histories* are handled by WaterRunwayForecaster instead.
    horizon = int(max(smooth_window + 2, horizon_days or 0))
    days = np.arange(horizon, dtype=float)
    burn_series = np.full(horizon, float(burn_rate), dtype=float)
    smoothed = rolling_smooth(burn_series, smooth_window)
    model = LinearRegression()
    model.fit(days[:, None], smoothed)
    # Estimated steady burn = regression value at the last day (== series value
    # for a constant series).  Guards against a degenerate fit.
    estimated_burn = float(model.predict(np.array([[days[-1]]]))[0])

    if estimated_burn <= ZERO_BURN_EPS:  # zero-burn guard (fitted, not just input)
        runway = DAY_CAP
    else:
        runway = max(0.0, float(cistern_liters / estimated_burn))  # non-negative clamp
    runway = min(runway, DAY_CAP)

    if runway <= WATER_CRITICAL_DAYS:
        status = "critical"
    elif runway <= WATER_WARNING_DAYS:
        status = "warning"
    else:
        status = "ok"

    return {
        "cistern_liters": float(cistern_liters),
        "burn_rate": float(burn_rate),
        "days_left": round(runway, 1),
        "status": status,
    }


__all__ = [
    "WORM_FEATURES",
    "PRESET_CODES",
    "DEFAULT_HARVEST_LEVELS",
    "WATER_CRITICAL_DAYS",
    "WATER_WARNING_DAYS",
    "DAY_CAP",
    "ZERO_BURN_EPS",
    "WormRiskModel",
    "WaterRunwayForecaster",
    "build_worm_training_set",
    "train_worm_risk_model",
    "forecast_water_runway",
    "rolling_smooth",
]


# ---------------------------------------------------------------------------
# Demo / self-check entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":  # pragma: no cover - manual demo
    import json

    model, data, report = train_worm_risk_model()
    print("== M2 worm-risk model (synthetic) ==")
    print(json.dumps(report, indent=2))

    grid = generate_grid("worm_surge", harvest_intensity=0.2)
    lo = model.predict_cells(grid, harvest_intensity=0.2)
    hi = model.predict_cells(grid, harvest_intensity=0.9)
    assert (hi > lo).any(), "model must respond to harvest_intensity"
    print(f"\nharvest sensitivity: risk mean {lo.mean():.3f} (hi=0.2) -> "
          f"{hi.mean():.3f} (hi=0.9)  [harvest importance {model.harvest_importance:.3f}]")

    print("\n== M2 water-runway forecast (contract examples) ==")
    for args in [(1200, 180), (1200, 0), (0, 180), (500, 20), (3000, 25)]:
        out = forecast_water_runway(*args)
        print(f"  cistern={args[0]:>5}, burn={args[1]:>4} -> {out}")

    print("\nM2 self-check passed.")
