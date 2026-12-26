"""Arrakis Vanguard — Deterministic Desert Simulator (Milestone M1).

This module is the simulation core for Track 2 "Arrakis Pulse".  It generates a
fully *deterministic* desert grid for a named preset so that live demos,
replays, and the ML/routing lanes can be reproduced bit-for-bit from a seed.

Design notes (see ARCHITECTURE.md)
-----------------------------------
- "Determinism: Seeded presets (`normal`, `worm_surge`, `sabotage`) so live
  demos never stall."  Every spatial field is produced by spectral synthesis
  (a seeded sum of sinusoids) rather than white noise, so the terrain looks
  coherent and the output is a pure function of ``(preset, seed, grid_size,
  harvest_intensity, horizon)``.
- Harvest intensity is a *global* operating input.  To keep the spatial fields
  (seismic / terrain / spice) stable while only the derived ``worm_risk``
  reacts to it, we isolate the RNG into independent sub-streams.  That means
  sweeping ``harvest_intensity`` changes worm risk (and the cistern burn
  series) but never reshuffles the underlying terrain — a property the M4
  sensitivity tests rely on.
- Honesty rule: everything here is synthetic telemetry.  No function in this
  module claims to be a real-world measurement.

Only this file is in-scope for M1 (lane: ``feat/ml-routing``).  Routing (M3)
and the ML models (M2) build on the fields exported here.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

#: Preset identifiers, matching SCHEMA.md and CONTRACT.md exactly.
PRESETS: Tuple[str, ...] = ("normal", "worm_surge", "sabotage")

#: Default seed so an unconfigured demo run is reproducible out of the box.
DEFAULT_SEED: int = 742  # homage to the house Atreides sietch

#: Default grid resolution; CONTRACT.md's examples use a 20x20 grid.
DEFAULT_GRID_SIZE: int = 20

#: Default length (in days) of the cistern burn series.
DEFAULT_HORIZON: int = 30

#: The shared cell/coordinate schema.  Every cell on the wire carries ``x``
#: (column) and ``y`` (row) plus the two features the contract requires.
#: The simulator additionally carries the full feature set (see CELL_FEATURES).
CELL_COORDS: Tuple[str, ...] = ("x", "y")
#: The two features that CONTRACT.md's /api/grid/risk response exposes.
CONTRACT_CELL_FEATURES: Tuple[str, ...] = ("worm_risk", "spice_density")
#: The full per-cell feature set the simulator produces (superset of the
#: above, plus the raw physical drivers M2 and M4 will consume).
CELL_FEATURES: Tuple[str, ...] = (
    "seismic",
    "terrain",
    "spice_density",
    "worm_risk",
)

#: The cistern burn series is a 1-D temporal quantity (one value per day),
#: distinct from the per-cell spatial fields.
CISTERN_BURN_FIELD: str = "cistern_burn"


# ---------------------------------------------------------------------------
# Preset configuration
# ---------------------------------------------------------------------------
# Each preset is a dict of the scalar knobs that shape the simulation.
#
#   seismic_amp   amplitude of the base seismic-vibration field (0..1 scale)
#   seismic_freq  relative oscillation scale of the seismic field
#   terrain_amp   amplitude of the terrain roughness field
#   spice_base    mean spice density across the dunes
#   spice_amp    spice field variability
#   worm_offset   baseline worm-risk offset (before harvest coupling)
#   s_seis        how strongly seismic vibration lifts worm risk
#   s_terr        how strongly terrain roughness lifts worm risk
#   harvest_gain  how strongly harvest_intensity amplifies worm risk
#   risk_k        saturation rate of the 1 - exp(-k*x) risk transform
#   burn_base     baseline daily cistern water burn (liters/day)
#   burn_amp      amplitude of the periodic component of the burn series
#   sabotage      whether to inject deterministic sensor/cistern spikes

_PRESET_CONFIG: Dict[str, Dict[str, float]] = {
    "normal": {
        "seismic_amp": 0.55,
        "seismic_freq": 1.0,
        "terrain_amp": 0.50,
        "spice_base": 0.55,
        "spice_amp": 0.30,
        "worm_offset": 0.12,
        "s_seis": 0.90,
        "s_terr": 0.35,
        "harvest_gain": 0.60,
        "risk_k": 1.40,
        "burn_base": 160.0,
        "burn_amp": 25.0,
        "sabotage": 0.0,
    },
    "worm_surge": {
        "seismic_amp": 0.90,
        "seismic_freq": 1.6,
        "terrain_amp": 0.65,
        "spice_base": 0.60,
        "spice_amp": 0.35,
        "worm_offset": 0.42,
        "s_seis": 1.60,
        "s_terr": 0.60,
        "harvest_gain": 0.95,
        "risk_k": 1.60,
        "burn_base": 190.0,
        "burn_amp": 40.0,
        "sabotage": 0.0,
    },
    "sabotage": {
        "seismic_amp": 0.50,
        "seismic_freq": 1.0,
        "terrain_amp": 0.45,
        "spice_base": 0.45,
        "spice_amp": 0.35,
        "worm_offset": 0.28,
        "s_seis": 0.80,
        "s_terr": 0.35,
        "harvest_gain": 0.70,
        "risk_k": 1.50,
        "burn_base": 150.0,
        "burn_amp": 30.0,
        "sabotage": 1.0,
    },
}


def list_presets() -> List[str]:
    """Return the supported preset names (order: normal, worm_surge, sabotage)."""
    return list(PRESETS)


def _require_preset(preset: str) -> Dict[str, float]:
    cfg = _PRESET_CONFIG.get(preset)
    if cfg is None:
        raise ValueError(
            f"Unknown preset {preset!r}; expected one of {list(PRESETS)}"
        )
    return cfg


# ---------------------------------------------------------------------------
# Field synthesis helpers
# ---------------------------------------------------------------------------

def _synth_field(
    rng: np.random.Generator,
    shape: Tuple[int, int],
    *,
    amp: float,
    freq: float,
    n_modes: int = 5,
    base: float = 0.5,
) -> np.ndarray:
    """Build a smooth, spatially coherent 2-D field in roughly [0, 1].

    The field is a seeded sum of 2-D sinusoids ("spectral synthesis").  It is
    a pure function of the seed, so the same seed always yields the same
    field.  The result is min-max normalised to [0, 1] and then re-scaled to
    ``[base - amp/2, base + amp/2]`` clipped to [0, 1].
    """
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w]
    field = np.zeros((h, w), dtype=float)
    denom = max(min(h, w) - 1, 1)
    for _ in range(n_modes):
        # Low, per-mode frequencies -> a handful of undulations per domain.
        fx = rng.uniform(0.8, 2.4) * freq * (2.0 * math.pi) / denom
        fy = rng.uniform(0.8, 2.4) * freq * (2.0 * math.pi) / denom
        phase = rng.uniform(0.0, 2.0 * math.pi)
        mode_amp = rng.uniform(0.5, 1.5)
        field += mode_amp * np.sin(xx * fx + yy * fy + phase)

    # Normalise to [0, 1].
    lo, hi = float(field.min()), float(field.max())
    span = (hi - lo) or 1.0
    field = (field - lo) / span

    # Map to a centred band around `base` with total width `amp`, clip to [0,1].
    scaled = base - amp / 2.0 + amp * field
    return np.clip(scaled, 0.0, 1.0)


def _add_spikes(
    rng: np.random.Generator,
    shape: Tuple[int, int],
    *,
    n_spikes: int,
    intensity: float,
    kind: str,
) -> np.ndarray:
    """Return a smooth field of localised Gaussian bumps (deterministic).

    ``kind == "seismic"`` produces positive vibration hot-spots; the caller
    applies it to whichever field it likes.  Used by the ``sabotage`` preset to
    emulate compromised / spoofed sensors.
    """
    h, w = shape
    bumps = np.zeros((h, w), dtype=float)
    yy, xx = np.mgrid[0:h, 0:w]
    sigma = max(min(h, w) * 0.08, 1.5)
    for _ in range(int(n_spikes)):
        cy = int(rng.integers(0, h))
        cx = int(rng.integers(0, w))
        amp = rng.uniform(0.5, 1.0) * intensity
        r2 = (xx - cx) ** 2 + (yy - cy) ** 2
        bumps += amp * np.exp(-r2 / (2.0 * sigma * sigma))
    # normalise the bump layer to [0,1] so callers can blend it predictably
    lo, hi = float(bumps.min()), float(bumps.max())
    span = (hi - lo) or 1.0
    return (bumps - lo) / span


# ---------------------------------------------------------------------------
# Result containers
# ---------------------------------------------------------------------------

@dataclass
class SimulatedGrid:
    """A deterministic desert grid for a single preset.

    Spatial fields have shape ``(grid_size, grid_size)`` and are indexed as
    ``field[y, x]`` (y = row, x = column).  ``cistern_burn`` is a 1-D series
    with one entry per day of ``horizon``.

    Attributes
    ----------
    preset:           preset name that produced this grid
    seed:            the integer seed
    grid_size:        side length of the square grid
    harvest_intensity: the global harvest operating input (0..1)
    seismic, terrain, spice_density, worm_risk: spatial arrays (float, 0..1)
    cistern_burn:     1-D daily water burn series (liters/day, >= 0)
    """

    preset: str
    seed: int
    grid_size: int
    harvest_intensity: float
    horizon: int
    seismic: np.ndarray = field(repr=False)
    terrain: np.ndarray = field(repr=False)
    spice_density: np.ndarray = field(repr=False)
    worm_risk: np.ndarray = field(repr=False)
    cistern_burn: np.ndarray = field(repr=False)

    # -- accessors ---------------------------------------------------------

    def feature(self, name: str) -> np.ndarray:
        """Return the raw spatial field array named ``name`` (0..1)."""
        if name not in CELL_FEATURES:
            raise KeyError(f"Unknown field {name!r}; expected one of {list(CELL_FEATURES)}")
        return getattr(self, name)

    def burn_series(self) -> pd.Series:
        """Return the cistern burn series as a pandas Series indexed by day."""
        return pd.Series(self.cistern_burn, name=CISTERN_BURN_FIELD)

    def burn_rate(self) -> float:
        """Mean daily burn rate (liters/day) over the horizon."""
        return float(self.cistern_burn.mean())

    # -- contract / export -------------------------------------------------

    def cells(self, decimals: int = 3) -> List[Dict[str, Any]]:
        """Contract-exact cell list for ``/api/grid/risk``.

        Returns one dict per cell with ``x``, ``y``, ``worm_risk`` and
        ``spice_density`` — the exact shape in CONTRACT.md.
        """
        out: List[Dict[str, Any]] = []
        for y in range(self.grid_size):
            for x in range(self.grid_size):
                out.append(
                    {
                        "x": int(x),
                        "y": int(y),
                        "worm_risk": round(float(self.worm_risk[y, x]), decimals),
                        "spice_density": round(float(self.spice_density[y, x]), decimals),
                    }
                )
        return out

    def cells_full(self, decimals: int = 3) -> List[Dict[str, Any]]:
        """Every cell with the full simulator feature set (superset of cells())."""
        out: List[Dict[str, Any]] = []
        for y in range(self.grid_size):
            for x in range(self.grid_size):
                row: Dict[str, Any] = {"x": int(x), "y": int(y)}
                for fname in CELL_FEATURES:
                    row[fname] = round(float(self.feature(fname)[y, x]), decimals)
                out.append(row)
        return out

    def as_dataframe(self) -> pd.DataFrame:
        """All cells as a pandas DataFrame (one row per cell, y-major order).

        Columns: x, y, seismic, terrain, spice_density, worm_risk, plus
        ``cistern_burn_mean`` so the burn series travels with the frame.
        """
        rows: List[Dict[str, Any]] = []
        for y in range(self.grid_size):
            for x in range(self.grid_size):
                rec: Dict[str, Any] = {"x": int(x), "y": int(y)}
                for fname in CELL_FEATURES:
                    rec[fname] = float(self.feature(fname)[y, x])
                rows.append(rec)
        df = pd.DataFrame(rows, columns=["x", "y", *CELL_FEATURES])
        df["cistern_burn_mean"] = self.burn_rate()
        return df

    def summary(self) -> Dict[str, Any]:
        """Scalar aggregate view of the grid — handy for demos and logging."""
        return {
            "preset": self.preset,
            "seed": self.seed,
            "grid_size": self.grid_size,
            "harvest_intensity": float(self.harvest_intensity),
            "horizon": self.horizon,
            "worm_risk_mean": round(float(self.worm_risk.mean()), 4),
            "worm_risk_max": round(float(self.worm_risk.max()), 4),
            "spice_density_mean": round(float(self.spice_density.mean()), 4),
            "seismic_mean": round(float(self.seismic.mean()), 4),
            "terrain_mean": round(float(self.terrain.mean()), 4),
            "burn_rate": round(self.burn_rate(), 2),
        }


# ---------------------------------------------------------------------------
# Generation
# ---------------------------------------------------------------------------

def generate_grid(
    preset: str = "normal",
    *,
    seed: int = DEFAULT_SEED,
    grid_size: int = DEFAULT_GRID_SIZE,
    harvest_intensity: float = 0.0,
    horizon: int = DEFAULT_HORIZON,
) -> SimulatedGrid:
    """Generate a deterministic desert grid for ``preset``.

    Parameters
    ----------
    preset:            one of :data:`PRESETS`
    seed:              RNG seed (reproducible from this alone)
    grid_size:         side length of the square grid
    harvest_intensity: global operating input in [0, 1].  Only affects
                      ``worm_risk`` and the ``cistern_burn`` series, never the
                      seismic/terrain/spice spatial fields.
    horizon:           number of days in the cistern burn series

    Returns
    -------
    SimulatedGrid with seeded, reproducible fields.
    """
    cfg = _require_preset(preset)
    if grid_size < 2:
        raise ValueError("grid_size must be >= 2")
    if not (0.0 <= harvest_intensity <= 1.0):
        raise ValueError("harvest_intensity must be within [0, 1]")
    if horizon < 1:
        raise ValueError("horizon must be >= 1")

    shape = (grid_size, grid_size)

    # Independent sub-streams keep spatial fields stable as harvest varies.
    ss = np.random.SeedSequence(seed)
    stream_seismic, stream_terrain, stream_spice, stream_sabotage, stream_burn = (
        ss.spawn(5)
    )
    rng_seismic = np.random.default_rng(stream_seismic)
    rng_terrain = np.random.default_rng(stream_terrain)
    rng_spice = np.random.default_rng(stream_spice)
    rng_sab = np.random.default_rng(stream_sabotage)
    rng_burn = np.random.default_rng(stream_burn)

    seismic = _synth_field(
        rng_seismic, shape, amp=cfg["seismic_amp"], freq=cfg["seismic_freq"]
    )
    terrain = _synth_field(
        rng_terrain, shape, amp=cfg["terrain_amp"], freq=1.0
    )
    spice = _synth_field(
        rng_spice, shape, amp=cfg["spice_amp"], freq=0.8, base=cfg["spice_base"]
    )

    if cfg["sabotage"]:
        # Spoofed / compromised sensors: inject localised vibration hot-spots
        # and a white-noise floor so the grid looks corrupted but stays
        # deterministic (drawn from the dedicated sabotage stream).
        spike_intensity = 0.9 * cfg["sabotage"]
        n_spikes = max(3, grid_size // 4)
        seismic_spikes = _add_spikes(
            rng_sab, shape, n_spikes=n_spikes, intensity=spike_intensity, kind="seismic"
        )
        seismic = np.clip(0.6 * seismic + 0.4 * seismic_spikes, 0.0, 1.0)
        noise = rng_sab.random(shape) * 0.2 * cfg["sabotage"]
        seismic = np.clip(seismic + noise, 0.0, 1.0)
        spice = np.clip(spice + rng_sab.random(shape) * 0.15 * cfg["sabotage"], 0.0, 1.0)

    # -- worm risk --------------------------------------------------------
    # Worms are drawn to vibration and stressed terrain; harvesting raises both
    # the vibration floor and water stress, so risk grows monotonically with
    # harvest_intensity.  The 1 - exp(-k*x) transform keeps it in [0, 1] with a
    # soft ceiling.
    harvest = float(harvest_intensity)
    base = (
        cfg["s_seis"] * seismic
        + cfg["s_terr"] * terrain
        + cfg["worm_offset"]
        + cfg["harvest_gain"] * harvest * (0.5 + 0.5 * seismic)
    )
    risk_k = cfg["risk_k"]
    worm_risk = np.clip(1.0 - np.exp(-risk_k * np.clip(base, 0.0, None)), 0.0, 1.0)

    # -- cistern burn series ----------------------------------------------
    days = np.arange(horizon, dtype=float)
    period = float(min(14, max(4, horizon // 2)))
    burn_phase = float(rng_burn.uniform(0.0, 2.0 * math.pi))
    burn = (
        cfg["burn_base"]
        + cfg["burn_amp"] * np.sin(2.0 * math.pi * days / period + burn_phase)
        + 6.0 * harvest  # heavier harvest -> faster cistern drawdown
        + rng_burn.standard_normal(horizon) * (cfg["burn_amp"] * 0.15)
    )
    if cfg["sabotage"]:
        # Cistern tampering / leaks: deterministic positive step spikes.
        n_jumps = max(2, horizon // 8)
        jump_days = np.sort(rng_sab.choice(horizon, size=n_jumps, replace=False))
        jump_mag = rng_sab.uniform(0.5, 1.2, size=n_jumps) * cfg["sabotage"]
        for jd, jm in zip(jump_days, jump_mag):
            burn[int(jd):] += float(jm) * cfg["burn_base"] * 0.4
    burn = np.clip(burn, 0.0, None)  # physical: burn rate can't be negative

    return SimulatedGrid(
        preset=preset,
        seed=int(seed),
        grid_size=int(grid_size),
        harvest_intensity=harvest,
        horizon=int(horizon),
        seismic=seismic,
        terrain=terrain,
        spice_density=spice,
        worm_risk=worm_risk,
        cistern_burn=burn,
    )


__all__ = [
    "PRESETS",
    "CELL_COORDS",
    "CONTRACT_CELL_FEATURES",
    "CELL_FEATURES",
    "CISTERN_BURN_FIELD",
    "DEFAULT_SEED",
    "DEFAULT_GRID_SIZE",
    "DEFAULT_HORIZON",
    "SimulatedGrid",
    "generate_grid",
    "list_presets",
]


# ---------------------------------------------------------------------------
# Demo / self-check entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":  # pragma: no cover - manual demo
    import json

    for p in PRESETS:
        g = generate_grid(p, harvest_intensity=0.6)
        print(f"== preset={p} ==")
        print(json.dumps(g.summary(), indent=2))
        # Confirm determinism: a second identical call must match exactly.
        g2 = generate_grid(p, harvest_intensity=0.6)
        assert np.array_equal(g.worm_risk, g2.worm_risk), "grid not deterministic"
        assert np.array_equal(g.cistern_burn, g2.cistern_burn)
        # Confirm harvest stability: spatial fields are independent of harvest.
        g_hi = generate_grid(p, harvest_intensity=1.0)
        assert np.array_equal(g.spice_density, g_hi.spice_density)
        assert np.array_equal(g.seismic, g_hi.seismic)
    print("\nM1 self-check passed: deterministic + harvest-stable.")
