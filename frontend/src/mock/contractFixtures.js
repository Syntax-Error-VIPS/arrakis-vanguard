export const contractFixtures = {
  grid: {
    grid_size: 20,
    preset: "normal",
    cells: Array.from({ length: 400 }, (_, i) => ({
      x: i % 20,
      y: Math.floor(i / 20),
      worm_risk: Math.random(),
      spice_density: Math.random(),
    })),
  },
  route_plan: {
    plan: "balanced",
    path: Array.from({ length: 20 }, (_, i) => [i, i]), // Diagonal path for mock
    distance: 28.4,
    risk_score: 0.34,
    water_cost: 14.2,
  },
  water_forecast: {
    cistern_liters: 1200,
    burn_rate: 180,
    days_left: 6.4,
    status: "warning",
  },
  delivery_verify: {
    manifest_id: "M-101",
    status: "quarantined",
    discrepancy_pct: 18.0,
    reasons: ["MISMATCH_EXCEEDS_TOLERANCE"],
  },
  deliveries_list: [
    {
      manifest_id: "M-101",
      crew_id: "C-1",
      spice_mined: 500,
      spice_received: 410,
      discrepancy_pct: 18.0,
      status: "quarantined",
      route_ok: true,
      reasons: ["MISMATCH_EXCEEDS_TOLERANCE"],
    }
  ]
};
