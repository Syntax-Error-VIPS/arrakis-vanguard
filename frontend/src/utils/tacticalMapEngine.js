export const GRID_RES = 100;
export const CENTER = [50, 50];

// Fast binary min-heap for A* on 100×100 grids
class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(node) {
    const a = this.a;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      const tmp = a[p];
      a[p] = a[i];
      a[i] = tmp;
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let l = (i << 1) + 1;
        let r = l + 1;
        let s = i;
        if (l < n && a[l].f < a[s].f) s = l;
        if (r < n && a[r].f < a[s].f) s = r;
        if (s === i) break;
        const tmp = a[i];
        a[i] = a[s];
        a[s] = tmp;
        i = s;
      }
    }
    return top;
  }
}

const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

// A* pathfinder supporting worm halos, clan danger, rock shelter bonus, AND route-diversity repulsion
function findDiverseRoute({
  wormRisk,
  clanThreat,
  rockShield,
  avoidMask,
  start,
  goal,
  wormWeight,
  clanWeight,
  shieldBonus,
  diversityPenalty,
  biasAngle = 0, // gentle directional corridor bias so routes split dramatically
}) {
  const N = GRID_RES * GRID_RES;
  const gScore = new Float32Array(N);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(N);
  cameFrom.fill(-1);
  const closed = new Uint8Array(N);

  const dxGoal = goal[0] - start[0];
  const dyGoal = goal[1] - start[1];
  const totalLen = Math.max(1, Math.hypot(dxGoal, dyGoal));
  const perpX = -dyGoal / totalLen;
  const perpY = dxGoal / totalLen;

  const sIdx = start[1] * GRID_RES + start[0];
  const gIdx = goal[1] * GRID_RES + goal[0];
  gScore[sIdx] = 0;

  const heap = new MinHeap();
  heap.push({ idx: sIdx, x: start[0], y: start[1], f: totalLen });

  while (heap.size > 0) {
    const cur = heap.pop();
    if (cur.idx === gIdx) break;
    if (closed[cur.idx]) continue;
    closed[cur.idx] = 1;

    const baseG = gScore[cur.idx];

    for (let d = 0; d < DIRS.length; d++) {
      const nx = cur.x + DIRS[d][0];
      const ny = cur.y + DIRS[d][1];
      if (nx < 0 || nx >= GRID_RES || ny < 0 || ny >= GRID_RES) continue;
      const nIdx = ny * GRID_RES + nx;
      if (closed[nIdx]) continue;

      const r = wormRisk[nIdx];
      const c = clanThreat[nIdx];
      const s = rockShield[nIdx];

      const wormCost = wormWeight * (r * r * 16 + (r > 0.55 ? 7 : 0) + (r > 0.78 ? 28 : 0));
      const clanCost = clanWeight * (c * c * 10 + (c > 0.65 ? 14 : 0));
      const repulse = avoidMask ? avoidMask[nIdx] * diversityPenalty : 0;

      // Smooth arc bias pulls Medium & Low-Risk onto visually distinct flanking corridors
      let arcBias = 0;
      if (biasAngle !== 0) {
        const vx = nx - start[0];
        const vy = ny - start[1];
        const proj = (vx * dxGoal + vy * dyGoal) / (totalLen * totalLen);
        const signedPerp = vx * perpX + vy * perpY;
        const desiredOffset = Math.sin(Math.max(0, Math.min(1, proj)) * Math.PI) * biasAngle * totalLen;
        arcBias = Math.abs(signedPerp - desiredOffset) * 0.095;
      }

      const rockDiscount = Math.max(0.45, 1 - s * shieldBonus);
      const stepCost = (DIRS[d][2] + wormCost + clanCost + repulse + arcBias) * rockDiscount;
      const tentative = baseG + stepCost;

      if (tentative < gScore[nIdx]) {
        gScore[nIdx] = tentative;
        cameFrom[nIdx] = cur.idx;
        const h = Math.hypot(goal[0] - nx, goal[1] - ny) * 0.82;
        heap.push({ idx: nIdx, x: nx, y: ny, f: tentative + h });
      }
    }
  }

  const path = [];
  let c = gIdx;
  if (cameFrom[c] === -1 && c !== sIdx) {
    return [[...start], [...goal]];
  }
  while (c !== -1) {
    path.push([c % GRID_RES, Math.floor(c / GRID_RES)]);
    if (c === sIdx) break;
    c = cameFrom[c];
  }
  path.reverse();
  return path;
}

// Stamp a soft repulsion band along a previously computed route so the next tier diverges cleanly
function markRouteMask(mask, path, radius = 6) {
  const step = Math.max(1, Math.floor(path.length / 40));
  for (let i = 0; i < path.length; i += step) {
    const [px, py] = path[i];
    const x0 = Math.max(0, px - radius);
    const x1 = Math.min(GRID_RES - 1, px + radius);
    const y0 = Math.max(0, py - radius);
    const y1 = Math.min(GRID_RES - 1, py + radius);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - px, y - py);
        if (d <= radius) {
          const val = 1 - d / (radius + 0.5);
          const idx = y * GRID_RES + x;
          if (val > mask[idx]) mask[idx] = val;
        }
      }
    }
  }
}

function addGaussian(field, cx, cy, radius, amp) {
  const sigma2 = 2 * (radius * 0.48) ** 2;
  const x0 = Math.max(0, Math.floor(cx - radius * 1.45));
  const x1 = Math.min(GRID_RES - 1, Math.ceil(cx + radius * 1.45));
  const y0 = Math.max(0, Math.floor(cy - radius * 1.45));
  const y1 = Math.min(GRID_RES - 1, Math.ceil(cy + radius * 1.45));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      const v = amp * Math.exp(-d2 / sigma2);
      const idx = y * GRID_RES + x;
      if (v > field[idx]) field[idx] = v;
    }
  }
}

function extractPeaks(field, count, minDist, minVal, avoidCenterDist = 14) {
  const candidates = [];
  for (let y = 5; y < GRID_RES - 5; y += 2) {
    for (let x = 5; x < GRID_RES - 5; x += 2) {
      const val = field[y * GRID_RES + x];
      if (val < minVal) continue;
      if (Math.hypot(x - CENTER[0], y - CENTER[1]) < avoidCenterDist) continue;
      candidates.push({ x, y, val });
    }
  }
  candidates.sort((a, b) => b.val - a.val);

  const picked = [];
  for (let i = 0; i < candidates.length && picked.length < count; i++) {
    const c = candidates[i];
    let ok = true;
    for (let j = 0; j < picked.length; j++) {
      if (Math.hypot(c.x - picked[j].x, c.y - picked[j].y) < minDist) {
        ok = false;
        break;
      }
    }
    if (ok) picked.push(c);
  }
  return picked;
}

const compassFromVec = (dx, dy) => {
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle >= -22.5 && angle < 22.5) return "E";
  if (angle >= 22.5 && angle < 67.5) return "SE";
  if (angle >= 67.5 && angle < 112.5) return "S";
  if (angle >= 112.5 && angle < 157.5) return "SW";
  if (angle >= -67.5 && angle < -22.5) return "NE";
  if (angle >= -112.5 && angle < -67.5) return "N";
  if (angle >= -157.5 && angle < -112.5) return "NW";
  return "W";
};

function evaluateRoute({ path, wormRisk, clanThreat, waterMap, spiceDensity, cls, crewSize = 48 }) {
  let dist = 0;
  let wormSum = 0;
  let wormPeak = 0;
  let clanSum = 0;
  let waterSum = 0;

  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    if (i > 0) dist += Math.hypot(x - path[i - 1][0], y - path[i - 1][1]);
    const idx = y * GRID_RES + x;
    const r = wormRisk[idx];
    wormSum += r;
    if (r > wormPeak) wormPeak = r;
    clanSum += clanThreat[idx];
    waterSum += waterMap[idx];
  }

  const len = Math.max(1, path.length);
  const avgWorm = wormSum / len;
  const avgClan = clanSum / len;
  const waterRelief = (waterSum / len) * 6;

  // Risk & casualty modeling
  const clsBias = cls === "greedy" ? 1.25 : cls === "medium" ? 0.85 : 0.42;
  const wormExposurePct = Math.min(96, Math.round((avgWorm * 0.65 + wormPeak * 0.35) * 100 * (cls === "greedy" ? 1.05 : cls === "medium" ? 0.92 : 0.78)));
  const clanAmbushPct = Math.min(92, Math.round(avgClan * 115 * clsBias));
  const combinedHazard = Math.min(0.95, (wormExposurePct * 0.62 + clanAmbushPct * 0.38) / 100);

  const avgDeaths = Math.max(0, Math.round(crewSize * combinedHazard * 0.42));
  const minDeaths = Math.max(0, avgDeaths - (cls === "low" ? 1 : 2));
  const maxDeaths = avgDeaths + (cls === "greedy" ? 4 : cls === "medium" ? 2 : 1);
  const survivalPct = Math.max(22, Math.min(99, Math.round(((crewSize - avgDeaths) / crewSize) * 100)));

  const waterL = Math.max(8, Math.round(dist * 0.92 - waterRelief + (cls === "low" ? 6 : 0)));
  const fuelCells = Math.max(4, Math.round(dist * 0.44 + (cls === "greedy" ? 3 : 0)));
  const end = path[path.length - 1] || CENTER;
  const spiceKg = Math.round((420 + spiceDensity[end[1] * GRID_RES + end[0]] * 680) * (cls === "greedy" ? 1.1 : cls === "medium" ? 1.0 : 0.92));
  const etaMin = Math.round(dist * (cls === "greedy" ? 1.15 : cls === "medium" ? 1.4 : 1.72));

  return {
    distance: Number(dist.toFixed(1)),
    etaMin,
    waterL,
    fuelCells,
    spiceKg,
    wormExposurePct,
    clanAmbushPct,
    avgRiskPct: Math.round(combinedHazard * 100),
    estDeathsMin: minDeaths,
    estDeathsMax: maxDeaths,
    estDeathsAvg: avgDeaths,
    survivalPct,
  };
}

export function buildTacticalWorld({ gridData, intensity = 0.6, preset = "normal" }) {
  const wormRisk = new Float32Array(GRID_RES * GRID_RES);
  const spiceDensity = new Float32Array(GRID_RES * GRID_RES);
  const waterMap = new Float32Array(GRID_RES * GRID_RES);
  const rockShield = new Float32Array(GRID_RES * GRID_RES);
  const clanThreat = new Float32Array(GRID_RES * GRID_RES);

  const surgeBoost = preset === "worm_surge" ? 0.16 : preset === "sabotage" ? 0.08 : 0;
  const sabBoost = preset === "sabotage" ? 18 : preset === "worm_surge" ? 6 : 0;
  const heatScale = 0.88 + intensity * 0.28 + surgeBoost;

  let isLive = false;
  let wormSpecs = [];
  let spicePoints = [];

  if (gridData && Array.isArray(gridData.cells) && gridData.cells.length > 0) {
    isLive = true;
    const srcSize = gridData.grid_size || Math.round(Math.sqrt(gridData.cells.length));
    const srcRisk = new Float32Array(srcSize * srcSize);
    const srcSpice = new Float32Array(srcSize * srcSize);

    for (let i = 0; i < gridData.cells.length; i++) {
      const c = gridData.cells[i];
      if (c.x >= 0 && c.x < srcSize && c.y >= 0 && c.y < srcSize) {
        const idx = c.y * srcSize + c.x;
        srcRisk[idx] = c.worm_risk;
        srcSpice[idx] = c.spice_density;
      }
    }

    const sample = (arr, fx, fy) => {
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const x1 = Math.min(srcSize - 1, x0 + 1);
      const y1 = Math.min(srcSize - 1, y0 + 1);
      const tx = fx - x0;
      const ty = fy - y0;
      const top = arr[y0 * srcSize + x0] + (arr[y0 * srcSize + x1] - arr[y0 * srcSize + x0]) * tx;
      const bot = arr[y1 * srcSize + x0] + (arr[y1 * srcSize + x1] - arr[y1 * srcSize + x0]) * tx;
      return top + (bot - top) * ty;
    };

    for (let y = 0; y < GRID_RES; y++) {
      const fy = (y / (GRID_RES - 1)) * (srcSize - 1);
      for (let x = 0; x < GRID_RES; x++) {
        const fx = (x / (GRID_RES - 1)) * (srcSize - 1);
        const idx = y * GRID_RES + x;
        wormRisk[idx] = sample(srcRisk, fx, fy);
        spiceDensity[idx] = sample(srcSpice, fx, fy);
      }
    }

    wormSpecs = extractPeaks(wormRisk, 5, 18, 0.55, 13).map((p, i) => ({
      x: p.x,
      y: p.y,
      val: p.val,
      tx: Math.max(6, Math.min(94, p.x + Math.round(Math.sign(CENTER[0] - p.x || 1) * (10 + i * 2)))),
      ty: Math.max(6, Math.min(94, p.y + Math.round(Math.sign(CENTER[1] - p.y || 1) * (8 + i)))),
    }));
    spicePoints = extractPeaks(spiceDensity, 5, 18, 0.48, 15).map((p, i) => ({
      ...p,
      id: `S${i + 1}`,
      label: `Spice Vein S${i + 1}`,
    }));
  } else {
    const rawWorms =
      preset === "worm_surge"
        ? [
            { x: 32, y: 31, r: 22, amp: 1.0, tx: 42, ty: 40 },
            { x: 70, y: 35, r: 20, amp: 0.96, tx: 60, ty: 44 },
            { x: 64, y: 72, r: 22, amp: 0.98, tx: 56, ty: 60 },
            { x: 25, y: 69, r: 19, amp: 0.92, tx: 37, ty: 60 },
            { x: 52, y: 19, r: 17, amp: 0.88, tx: 50, ty: 32 },
          ]
        : [
            { x: 33, y: 31, r: 21, amp: 1.0, tx: 42, ty: 38 },
            { x: 69, y: 35, r: 18, amp: 0.92, tx: 60, ty: 43 },
            { x: 65, y: 71, r: 20, amp: 0.94, tx: 57, ty: 62 },
            { x: 26, y: 70, r: 17, amp: 0.86, tx: 35, ty: 61 },
          ];

    rawWorms.forEach((w) => addGaussian(wormRisk, w.x, w.y, w.r, Math.min(1, w.amp * heatScale)));
    wormSpecs = rawWorms.map((w) => ({ ...w, val: Math.min(1, w.amp * heatScale) }));

    const rawSpices = [
      { x: 18, y: 18, r: 16, amp: 0.98 },
      { x: 82, y: 20, r: 15, amp: 0.94 },
      { x: 84, y: 62, r: 16, amp: 0.91 },
      { x: 50, y: 86, r: 17, amp: 0.96 },
      { x: 14, y: 52, r: 15, amp: 0.89 },
    ];
    rawSpices.forEach((s) => addGaussian(spiceDensity, s.x, s.y, s.r, s.amp));
    spicePoints = rawSpices.map((s, i) => ({
      id: `S${i + 1}`,
      label: `Spice Vein S${i + 1}`,
      x: s.x,
      y: s.y,
      val: s.amp,
    }));
  }

  // Fallback guarantees
  if (wormSpecs.length === 0) {
    wormSpecs = [
      { x: 33, y: 31, tx: 42, ty: 38, val: 0.94 },
      { x: 69, y: 35, tx: 60, ty: 43, val: 0.89 },
      { x: 65, y: 71, tx: 57, ty: 62, val: 0.91 },
      { x: 26, y: 70, tx: 35, ty: 61, val: 0.84 },
    ];
    wormSpecs.forEach((w) => addGaussian(wormRisk, w.x, w.y, 19, w.val));
  }
  if (spicePoints.length === 0) {
    spicePoints = [
      { id: "S1", label: "Spice Vein S1", x: 18, y: 18, val: 0.96 },
      { id: "S2", label: "Spice Vein S2", x: 82, y: 20, val: 0.93 },
      { id: "S3", label: "Spice Vein S3", x: 84, y: 62, val: 0.9 },
      { id: "S4", label: "Spice Vein S4", x: 50, y: 86, val: 0.95 },
      { id: "S5", label: "Spice Vein S5", x: 14, y: 52, val: 0.88 },
    ];
    spicePoints.forEach((s) => addGaussian(spiceDensity, s.x, s.y, 15, s.val));
  }

  // Build rich Worm Alert entities with predicted heading, length, speed & ETA
  const worms = wormSpecs.map((w, i) => {
    const dx = w.tx - w.x;
    const dy = w.ty - w.y;
    const heading = compassFromVec(dx, dy);
    const speedKmh = Math.round(28 + w.val * 34 + (preset === "worm_surge" ? 14 : 0));
    const distToHq = Math.hypot(CENTER[0] - w.x, CENTER[1] - w.y);
    const etaMin = Math.max(4, Math.round((distToHq / Math.max(1, speedKmh)) * 42));
    const lengthM = Math.round(210 + w.val * 240);
    const severity = w.val > 0.88 ? "CRITICAL" : w.val > 0.72 ? "WARNING" : "WATCH";
    const action =
      severity === "CRITICAL"
        ? "Evacuate sector & deploy thumper decoy"
        : severity === "WARNING"
        ? "Reroute harvesters via rock ridge"
        : "Keep seismic watch active";

    return {
      id: `W${i + 1}`,
      name: `Shai-Hulud Alpha-${i + 1}`,
      x: w.x,
      y: w.y,
      tx: w.tx,
      ty: w.ty,
      val: w.val,
      heading,
      speedKmh,
      lengthM,
      etaMin,
      distToHq: Number(distToHq.toFixed(1)),
      severity,
      action,
    };
  });

  // Off-World Clans — camps, patrol vectors, armies, weapons/tech, win % & war chance %
  const clans = [
    {
      id: "C1",
      name: "House Harkonnen",
      origin: "Giedi Prime",
      color: "#F43F5E",
      x: 19,
      y: 26,
      tx: 32,
      ty: 37,
      army: 2450 + (preset === "sabotage" ? 450 : 0),
      weapons: "Heavy Lasguns, Armored Ornithopters & Siege Mortars",
      techTier: "Tier 4 · Industrial Military",
      winChancePct: Math.max(24, Math.min(72, 41 - Math.round(sabBoost * 0.5))),
      warChancePct: Math.min(97, 74 + sabBoost),
      stance: "HOSTILE",
      etaHours: preset === "sabotage" ? 3 : 9,
      movementNote: "Advance scout column converging southeast toward Sector 42.",
    },
    {
      id: "C2",
      name: "Sardaukar Legion",
      origin: "Salusa Secundus",
      color: "#C084FC",
      x: 80,
      y: 25,
      tx: 66,
      ty: 36,
      army: 1180,
      weapons: "Pulse Blades, Holtzman Shields & Orbital Drop Pods",
      techTier: "Tier 5 · Imperial Elite",
      winChancePct: Math.max(18, Math.min(62, 33 - Math.round(sabBoost * 0.35))),
      warChancePct: Math.min(92, 58 + Math.round(sabBoost * 0.7)),
      stance: "ELEVATED",
      etaHours: 14,
      movementNote: "Drop-ship silhouettes detected along the northern basin ridge.",
    },
    {
      id: "C3",
      name: "Outer Rim Smugglers",
      origin: "Tupile Corridor",
      color: "#F59E0B",
      x: 78,
      y: 78,
      tx: 64,
      ty: 70,
      army: 640,
      weapons: "Modified Maula Pistols, Stealth Buggies & Jammer Nets",
      techTier: "Tier 2 · Guerrilla",
      winChancePct: 81,
      warChancePct: Math.min(68, 29 + Math.round(sabBoost * 0.6)),
      stance: "OPPORTUNIST",
      etaHours: 28,
      movementNote: "Raiding unguarded spice convoys; open to trade under threat.",
    },
    {
      id: "C4",
      name: "House Ordos Enclave",
      origin: "Sigma Draconis",
      color: "#2DD4BF",
      x: 20,
      y: 80,
      tx: 34,
      ty: 72,
      army: 1320,
      weapons: "Saboteur Drones, Toxin Darts & Cloaked Recon Skiffs",
      techTier: "Tier 4 · Cyber & Stealth",
      winChancePct: 56,
      warChancePct: Math.min(89, 52 + sabBoost),
      stance: "INFILTRATING",
      etaHours: 18,
      movementNote: "Encrypted relay pings near southern cistern perimeter.",
    },
  ];

  // Stamp clan threat radii into tactical grid
  clans.forEach((cl) => {
    addGaussian(clanThreat, cl.x, cl.y, 14, cl.warChancePct / 100);
    addGaussian(clanThreat, cl.tx, cl.ty, 9, (cl.warChancePct / 100) * 0.72);
  });

  // Water basins & Safe Rock shelters
  const rawWater = [
    { x: 50, y: 38, r: 12, amp: 0.94 },
    { x: 38, y: 58, r: 14, amp: 0.91 },
    { x: 74, y: 50, r: 13, amp: 0.87 },
    { x: 48, y: 74, r: 12, amp: 0.82 },
  ];
  rawWater.forEach((wp) => addGaussian(waterMap, wp.x, wp.y, wp.r, wp.amp));
  const waterPoints = rawWater.map((wp, i) => ({
    id: `H${i + 1}`,
    label: `Water H${i + 1}`,
    x: wp.x,
    y: wp.y,
    val: wp.amp,
  }));

  const rawRidges = [
    { x: 50, y: 50, r: 13, amp: 1.0 },
    { x: 46, y: 28, r: 11, amp: 0.86 },
    { x: 60, y: 48, r: 11, amp: 0.88 },
    { x: 40, y: 66, r: 11, amp: 0.85 },
    { x: 24, y: 42, r: 10, amp: 0.82 },
    { x: 76, y: 48, r: 10, amp: 0.84 },
  ];
  rawRidges.forEach((rk) => addGaussian(rockShield, rk.x, rk.y, rk.r, rk.amp));

  // Subtle organic ripple + calm center HQ buffer
  for (let y = 0; y < GRID_RES; y++) {
    for (let x = 0; x < GRID_RES; x++) {
      const idx = y * GRID_RES + x;
      const ripple = (Math.sin(x * 0.21 + y * 0.13) + Math.cos(x * 0.11 - y * 0.19)) * 0.02;
      const centerDist = Math.hypot(x - CENTER[0], y - CENTER[1]);
      const hqSuppress = centerDist < 9 ? 0.35 + (centerDist / 9) * 0.65 : 1;

      wormRisk[idx] = Math.max(0.03, Math.min(1, wormRisk[idx] * hqSuppress + ripple));
      spiceDensity[idx] = Math.max(0.02, Math.min(1, spiceDensity[idx] + ripple));
      waterMap[idx] = Math.max(0.02, Math.min(1, waterMap[idx] + ripple));
      rockShield[idx] = Math.max(0.02, Math.min(1, rockShield[idx] + ripple * 0.7));
      clanThreat[idx] = Math.max(0.02, Math.min(1, clanThreat[idx] * hqSuppress + ripple * 0.5));
    }
  }

  // Compute TRULY DISTINCT 3-tier A* routes (Greedy, Medium, Low-Risk) for every spice site
  const routes = [];
  spicePoints.forEach((sp, spIdx) => {
    const goal = [sp.x, sp.y];
    const sideSign = spIdx % 2 === 0 ? 1 : -1;

    // 1. Greedy: direct fast strike cutting right across open desert
    const greedyPath = findDiverseRoute({
      wormRisk,
      clanThreat,
      rockShield,
      avoidMask: null,
      start: CENTER,
      goal,
      wormWeight: 0.06,
      clanWeight: 0.05,
      shieldBonus: 0.05,
      diversityPenalty: 0,
      biasAngle: 0,
    });

    // 2. Medium: repelled off Greedy corridor + curves gently around hotspots
    const maskForMed = new Float32Array(GRID_RES * GRID_RES);
    markRouteMask(maskForMed, greedyPath, 7);
    const mediumPath = findDiverseRoute({
      wormRisk,
      clanThreat,
      rockShield,
      avoidMask: maskForMed,
      start: CENTER,
      goal,
      wormWeight: 2.2,
      clanWeight: 1.8,
      shieldBonus: 0.35,
      diversityPenalty: 4.8,
      biasAngle: 0.28 * sideSign,
    });

    // 3. Low-Risk: wide flanking arc avoiding Greedy + Medium + worms + clan camps
    const maskForLow = new Float32Array(maskForMed);
    markRouteMask(maskForLow, mediumPath, 8);
    const lowPath = findDiverseRoute({
      wormRisk,
      clanThreat,
      rockShield,
      avoidMask: maskForLow,
      start: CENTER,
      goal,
      wormWeight: 9.5,
      clanWeight: 6.5,
      shieldBonus: 0.6,
      diversityPenalty: 6.2,
      biasAngle: -0.44 * sideSign,
    });

    const add = (cls, label, color, path) => {
      const stats = evaluateRoute({
        path,
        wormRisk,
        clanThreat,
        waterMap,
        spiceDensity,
        cls,
      });
      routes.push({
        id: `${sp.id}-${cls}`,
        spiceId: sp.id,
        spiceLabel: sp.label,
        target: goal,
        cls,
        label,
        color,
        path,
        ...stats,
      });
    };

    add("greedy", "Greedy Route", "#FF6B2B", greedyPath);
    add("medium", "Medium Route", "#3EC3E3", mediumPath);
    add("low", "Low-Risk Route", "#34D399", lowPath);
  });

  // Resource Management & Population Overview
  const population = {
    total: 1840,
    harvesters: 420,
    defenders: 580,
    engineers: 310,
    civilians: 530,
    moralePct: preset === "worm_surge" ? 64 : preset === "sabotage" ? 58 : 79,
    dailyWaterUseL: 4920,
  };

  const inventory = [
    { id: "water", name: "Potable Water", qty: "14,200 L", pct: 48, daysLeft: 6.4, status: "WARNING", color: "#38BDF8" },
    { id: "spice", name: "Refined Spice", qty: "8,940 kg", pct: 76, daysLeft: 24, status: "OPTIMAL", color: "#F7CC4F" },
    { id: "fuel", name: "Fusion Fuel Cells", qty: "612 units", pct: 58, daysLeft: 11, status: "STABLE", color: "#E07A2C" },
    { id: "suits", name: "Active Stillsuits", qty: "1,790 / 1,840", pct: 97, daysLeft: 42, status: "OPTIMAL", color: "#34D399" },
    { id: "rations", name: "Field Rations", qty: "5,180 packs", pct: 41, daysLeft: 8, status: "WARNING", color: "#F59E0B" },
    { id: "ammo", name: "Lasgun & Shield Cells", qty: "340 crates", pct: preset === "sabotage" ? 29 : 66, daysLeft: preset === "sabotage" ? 3 : 14, status: preset === "sabotage" ? "CRITICAL" : "STABLE", color: "#F43F5E" },
  ];

  const insideUpdates = [
    { time: "12m ago", tag: "WATER", tone: "amber", msg: "Cistern B pressure dropped 4% — engineer team inspecting seal valve." },
    { time: "38m ago", tag: "SECURITY", tone: "red", msg: "Unidentified relay beacon intercepted near southern perimeter; sabotage check active." },
    { time: "1h ago", tag: "HARVEST", tone: "gold", msg: `Harvest intensity currently ${Math.round(intensity * 100)}% — projected output delta +${Math.round(intensity * 18)}%.` },
    { time: "2h ago", tag: "CREW", tone: "green", msg: "Shift-2 harvester crews rotated back inside rock shield wall. Zero casualties." },
    { time: "4h ago", tag: "INTEL", tone: "purple", msg: "Harkonnen ornithopter patrol spotted twice over northwest erg sector." },
  ];

  // Coverage stats
  let highRiskCells = 0;
  let spiceRichCells = 0;
  let waterRichCells = 0;
  let rockSafeCells = 0;
  for (let i = 0; i < GRID_RES * GRID_RES; i++) {
    if (wormRisk[i] > 0.56) highRiskCells++;
    if (spiceDensity[i] > 0.52) spiceRichCells++;
    if (waterMap[i] > 0.48) waterRichCells++;
    if (rockShield[i] > 0.52) rockSafeCells++;
  }

  return {
    isLive,
    wormRisk,
    spiceDensity,
    waterMap,
    rockShield,
    clanThreat,
    worms,
    spicePoints,
    waterPoints,
    clans,
    routes,
    population,
    inventory,
    insideUpdates,
    summary: {
      dangerPct: ((highRiskCells / (GRID_RES * GRID_RES)) * 100).toFixed(1),
      spicePct: ((spiceRichCells / (GRID_RES * GRID_RES)) * 100).toFixed(1),
      waterPct: ((waterRichCells / (GRID_RES * GRID_RES)) * 100).toFixed(1),
      rockPct: ((rockSafeCells / (GRID_RES * GRID_RES)) * 100).toFixed(1),
    },
  };
}
