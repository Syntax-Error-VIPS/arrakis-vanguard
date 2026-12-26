import React, { useRef, useEffect, useState, useMemo } from "react";
import SandDustBlock from "./SandDustBlock";
import { GRID_RES, CENTER, buildTacticalWorld } from "../utils/tacticalMapEngine";

const LAYER_TILES = [
  {
    id: "combined",
    title: "Global Map",
    sub: "All Pointers & Routes",
    accent: "#3EC3E3",
    icon: "◈",
  },
  {
    id: "water",
    title: "Water",
    sub: "Dew & Cistern Basins",
    accent: "#38BDF8",
    icon: "💧",
  },
  {
    id: "spice",
    title: "Spice",
    sub: "Melange Veins",
    accent: "#F7CC4F",
    icon: "◆",
  },
  {
    id: "worms",
    title: "Worms",
    sub: "Seismic Breach Zones",
    accent: "#E03B2A",
    icon: "▲",
  },
  {
    id: "safe",
    title: "Safe Rock",
    sub: "Shielded Corridors",
    accent: "#34D399",
    icon: "⬡",
  },
];

const ROUTE_FILTERS = [
  { id: "all", label: "All Routes", color: "#F5E6D3" },
  { id: "greedy", label: "Greedy", color: "#FF6B2B" },
  { id: "medium", label: "Medium", color: "#3EC3E3" },
  { id: "low", label: "Low-Risk", color: "#34D399" },
];

const LAYER_DESCRIPTIONS = {
  combined:
    "Full tactical overview centered on our HQ (50, 50). Displays every detected Spice vein (gold diamonds), Worm breach core (red triangles), Water basin (blue droplets), and all A* routes to every spice site classified as Greedy, Medium, or Low-Risk.",
  water:
    "Sub-surface moisture scan highlighting where water cisterns and dew basins can form. Bright aqua tiles mark the strongest hydration pockets that lower harvester burn cost.",
  spice:
    "Melange concentration scan locating every harvestable spice blow across the 100×100 sector grid. Bright gold pockets denote peak-yield veins (S1–S5).",
  worms:
    "Seismic threat map mirroring Shai-Hulud breach intensity. Dark espresso is safe sand; ochre, bright orange, and crimson pinpoint lethal worm hotspots to route around.",
  safe:
    "Elevated bedrock & Coriolis storm-shelter corridors (my tactical pick!). Rock outcrops dampen thumper vibration so worms rarely breach here — ideal spine for Low-Risk routes.",
};

// Discrete reference-photo palettes for crisp readable 100×100 blocks
const getCellColor = (layer, worm, spice, water, rock) => {
  if (layer === "water") {
    if (water > 0.72) return "#38BDF8";
    if (water > 0.50) return "#0284C7";
    if (water > 0.30) return "#0C4A6E";
    return "#1A1E24";
  }
  if (layer === "spice") {
    if (spice > 0.74) return "#F7CC4F";
    if (spice > 0.52) return "#D4952B";
    if (spice > 0.30) return "#7A5220";
    return "#2A1F16";
  }
  if (layer === "safe") {
    if (rock > 0.72) return "#34D399";
    if (rock > 0.50) return "#0F766E";
    if (rock > 0.30) return "#1E3A3A";
    return "#1B1714";
  }
  if (layer === "worms") {
    if (worm > 0.80) return "#C93221";
    if (worm > 0.56) return "#E57327";
    if (worm > 0.30) return "#925B28";
    return "#4A331F";
  }
  // Combined global map: crisp muted desert worm heatmap so routes & pointers POP!
  if (worm > 0.80) return "#A92B1D";
  if (worm > 0.56) return "#C25E1F";
  if (worm > 0.30) return "#744922";
  if (spice > 0.68) return "#8B6920";
  if (water > 0.68) return "#154A66";
  if (rock > 0.70) return "#27473F";
  return "#352518";
};

const drawDiamond = (ctx, x, y, r, fill, stroke) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
};

const drawTriangle = (ctx, x, y, r, fill, stroke) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.96, y + r * 0.82);
  ctx.lineTo(x - r * 0.96, y + r * 0.82);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
};

const drawDroplet = (ctx, x, y, r, fill, stroke) => {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.15);
  ctx.bezierCurveTo(x + r * 0.95, y - r * 0.1, x + r * 0.95, y + r, x, y + r);
  ctx.bezierCurveTo(x - r * 0.95, y + r, x - r * 0.95, y - r * 0.1, x, y - r * 1.15);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
};

const drawTag = (ctx, x, y, text, color) => {
  ctx.font = "bold 9px ui-monospace, monospace";
  const w = ctx.measureText(text).width + 8;
  const h = 13;
  const tx = Math.max(2, Math.min(500 - w - 2, x - w / 2));
  const ty = Math.max(2, y);
  ctx.fillStyle = "rgba(12, 8, 6, 0.88)";
  ctx.fillRect(tx, ty, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx, ty, w, h);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx + w / 2, ty + h / 2 + 0.5);
};

const GridCanvas = ({
  gridData,
  mode = "risk",
  intensity = 0.6,
  preset = "normal",
}) => {
  const staticCanvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const hoveredRef = useRef(null);

  const [activeLayer, setActiveLayer] = useState(
    mode === "spice" ? "spice" : "combined"
  );
  const [routeFilter, setRouteFilter] = useState("all");
  const [selectedSpice, setSelectedSpice] = useState("all");
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  const MAP_PX = 500;
  const CELL_PX = MAP_PX / GRID_RES;

  const world = useMemo(
    () => buildTacticalWorld({ gridData, intensity, preset }),
    [gridData, intensity, preset]
  );

  const visibleRoutes = useMemo(() => {
    return world.routes.filter((rt) => {
      if (selectedRouteId && rt.id !== selectedRouteId) return false;
      if (selectedSpice !== "all" && rt.spiceId !== selectedSpice) return false;
      if (routeFilter !== "all" && rt.cls !== routeFilter) return false;
      return true;
    });
  }, [world.routes, routeFilter, selectedSpice, selectedRouteId]);

  const tableRoutes = useMemo(() => {
    return world.routes.filter((rt) => {
      if (selectedSpice !== "all" && rt.spiceId !== selectedSpice) return false;
      if (routeFilter !== "all" && rt.cls !== routeFilter) return false;
      return true;
    });
  }, [world.routes, routeFilter, selectedSpice]);

  // Draw crisp 100×100 base layer heatmap
  useEffect(() => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = MAP_PX * dpr;
    canvas.height = MAP_PX * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#140D09";
    ctx.fillRect(0, 0, MAP_PX, MAP_PX);

    const gap = 0.7;
    for (let y = 0; y < GRID_RES; y++) {
      for (let x = 0; x < GRID_RES; x++) {
        const idx = y * GRID_RES + x;
        ctx.fillStyle = getCellColor(
          activeLayer,
          world.wormRisk[idx],
          world.spiceDensity[idx],
          world.waterMap[idx],
          world.rockShield[idx]
        );
        ctx.fillRect(
          x * CELL_PX + gap * 0.5,
          y * CELL_PX + gap * 0.5,
          CELL_PX - gap,
          CELL_PX - gap
        );
      }
    }

    // Subtle 10×10 tactical macro-quadrants
    ctx.strokeStyle = "rgba(245, 230, 211, 0.12)";
    ctx.lineWidth = 0.8;
    for (let g = 10; g < GRID_RES; g += 10) {
      const p = g * CELL_PX;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, MAP_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(MAP_PX, p);
      ctx.stroke();
    }

    // Subtle center crosshair axes passing through our HQ (50, 50)
    const hqPx = (CENTER[0] + 0.5) * CELL_PX;
    const hqPy = (CENTER[1] + 0.5) * CELL_PX;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 231, 163, 0.18)";
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hqPx, 0);
    ctx.lineTo(hqPx, MAP_PX);
    ctx.moveTo(0, hqPy);
    ctx.lineTo(MAP_PX, hqPy);
    ctx.stroke();
    ctx.restore();
  }, [world, activeLayer, CELL_PX]);

  // Dynamic overlay: classified routes, traveling beacons, distinct pointers, worm pulse, crosshair
  useEffect(() => {
    const fxCanvas = fxCanvasRef.current;
    if (!fxCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = MAP_PX * dpr;
    fxCanvas.height = MAP_PX * dpr;
    const ctx = fxCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = null;

    const showRoutes = activeLayer === "combined" || activeLayer === "spice" || activeLayer === "safe";
    const showWorms = activeLayer === "combined" || activeLayer === "worms" || activeLayer === "safe";
    const showSpice = activeLayer === "combined" || activeLayer === "spice";
    const showWater = activeLayer === "combined" || activeLayer === "water";

    const renderFX = (now) => {
      ctx.clearRect(0, 0, MAP_PX, MAP_PX);

      // 1) Classified A* routes (Low-Risk → Medium → Greedy draw order)
      if (showRoutes) {
        const order = { low: 0, medium: 1, greedy: 2 };
        const sorted = [...visibleRoutes].sort((a, b) => order[a.cls] - order[b.cls]);
        const dashOffset = prefersReduced ? 0 : -(now * 0.022);

        sorted.forEach((rt) => {
          if (rt.path.length < 2) return;
          const isFocused = selectedRouteId === rt.id;

          ctx.save();
          ctx.beginPath();
          rt.path.forEach(([x, y], i) => {
            const px = (x + 0.5) * CELL_PX;
            const py = (y + 0.5) * CELL_PX;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });

          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          ctx.strokeStyle = rt.color;
          ctx.globalAlpha = isFocused ? 1 : selectedRouteId ? 0.18 : 0.88;
          ctx.lineWidth = isFocused ? 4.2 : rt.cls === "medium" ? 2.4 : 2.1;
          ctx.shadowColor = rt.color;
          ctx.shadowBlur = isFocused ? 12 : 6;

          if (rt.cls === "greedy") {
            ctx.setLineDash([6, 4]);
            ctx.lineDashOffset = dashOffset;
          } else if (rt.cls === "low") {
            ctx.setLineDash([3, 3]);
            ctx.lineDashOffset = -dashOffset * 0.6;
          } else {
            ctx.setLineDash([]);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Traveling beacon along each visible route
          if (!prefersReduced && (isFocused || visibleRoutes.length <= 9 || rt.cls === "medium")) {
            const prog = ((now * 0.00018 + (rt.cls === "greedy" ? 0.3 : rt.cls === "low" ? 0.6 : 0)) % 1);
            const pt = rt.path[Math.floor(prog * (rt.path.length - 1))];
            const px = (pt[0] + 0.5) * CELL_PX;
            const py = (pt[1] + 0.5) * CELL_PX;
            ctx.save();
            ctx.fillStyle = "#FFFFFF";
            ctx.shadowColor = rt.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(px, py, isFocused ? 4 : 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      }

      // 2) Pulsing crimson rings around WORM pointers
      if (showWorms) {
        const pulse = (now * 0.0006) % 1;
        world.wormPoints.forEach((wp) => {
          const px = (wp.x + 0.5) * CELL_PX;
          const py = (wp.y + 0.5) * CELL_PX;

          ctx.save();
          ctx.strokeStyle = `rgba(255, 78, 52, ${(1 - pulse) * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 7 + pulse * 24, 0, Math.PI * 2);
          ctx.stroke();

          ctx.shadowColor = "#E03B2A";
          ctx.shadowBlur = 12;
          drawTriangle(ctx, px, py, 8.5, "#EF4444", "#FFF4E4");
          ctx.restore();
          drawTag(ctx, px, py + 10, wp.id, "#FF8A75");
        });
      }

      // 3) Aqua droplet markers for WATER pointers
      if (showWater) {
        world.waterPoints.forEach((wp) => {
          const px = (wp.x + 0.5) * CELL_PX;
          const py = (wp.y + 0.5) * CELL_PX;
          ctx.save();
          ctx.shadowColor = "#38BDF8";
          ctx.shadowBlur = 12;
          drawDroplet(ctx, px, py, 7.2, "#38BDF8", "#0B2434");
          ctx.restore();
          drawTag(ctx, px, py + 10, wp.id, "#7DD3FC");
        });
      }

      // 4) Golden diamond markers for SPICE pointers
      if (showSpice) {
        world.spicePoints.forEach((sp) => {
          const px = (sp.x + 0.5) * CELL_PX;
          const py = (sp.y + 0.5) * CELL_PX;
          const isPicked = selectedSpice === sp.id;
          ctx.save();
          if (isPicked) {
            ctx.strokeStyle = "#FFE7A3";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(px, py, 14, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.shadowColor = "#F7CC4F";
          ctx.shadowBlur = isPicked ? 18 : 12;
          drawDiamond(ctx, px, py, isPicked ? 9.5 : 8, "#F7CC4F", "#1B1209");
          ctx.restore();
          drawTag(ctx, px, py - 21, sp.id, "#FFE7A3");
        });
      }

      // 5) OUR LOCATION — Prominent Center HQ Beacon at (50, 50)
      const hqPx = (CENTER[0] + 0.5) * CELL_PX;
      const hqPy = (CENTER[1] + 0.5) * CELL_PX;
      const hqPulse = prefersReduced ? 0.3 : (now * 0.0007) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 231, 163, ${(1 - hqPulse) * 0.7})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(hqPx, hqPy, 9 + hqPulse * 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowColor = "#FFE7A3";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(hqPx, hqPy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#E07A2C";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = "#120E0B";
      ctx.beginPath();
      ctx.arc(hqPx, hqPy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawTag(ctx, hqPx, hqPy + 11, "HQ · YOU", "#FFFFFF");

      // 6) Hover crosshair
      const hv = hoveredRef.current;
      if (hv) {
        const hx = hv.x * CELL_PX;
        const hy = hv.y * CELL_PX;
        ctx.save();
        ctx.strokeStyle = "rgba(255, 231, 163, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx + CELL_PX / 2, 0);
        ctx.lineTo(hx + CELL_PX / 2, MAP_PX);
        ctx.moveTo(0, hy + CELL_PX / 2);
        ctx.lineTo(MAP_PX, hy + CELL_PX / 2);
        ctx.stroke();

        ctx.strokeStyle = "#FFE7A3";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(hx - 1, hy - 1, CELL_PX + 2, CELL_PX + 2);
        ctx.restore();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFX);
      }
    };

    rafId = requestAnimationFrame(renderFX);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [world, activeLayer, visibleRoutes, selectedRouteId, selectedSpice, CELL_PX]);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(GRID_RES - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * GRID_RES)));
    const y = Math.min(GRID_RES - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * GRID_RES)));
    const idx = y * GRID_RES + x;
    const cell = {
      x,
      y,
      risk: world.wormRisk[idx],
      spice: world.spiceDensity[idx],
      water: world.waterMap[idx],
      rock: world.rockShield[idx],
    };
    hoveredRef.current = cell;
    setHoveredCell(cell);
  };

  const handlePointerLeave = () => {
    hoveredRef.current = null;
    setHoveredCell(null);
  };

  return (
    <div className="space-y-4">
      {/* 5 Map Layer Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {LAYER_TILES.map((tile) => {
          const isActive = activeLayer === tile.id;
          return (
            <SandDustBlock key={tile.id} dustIntensity={0.65} bleed={24}>
              <button
                type="button"
                onClick={() => {
                  setActiveLayer(tile.id);
                  if (tile.id !== "combined" && tile.id !== "spice" && tile.id !== "safe") {
                    setSelectedRouteId(null);
                  }
                }}
                className={`w-full text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#2C1D13] shadow-[0_0_20px_rgba(224,122,44,0.28)] scale-[1.02]"
                    : "bg-[#1A120D] border-[#9B683C]/30 hover:border-[#9B683C]/70"
                }`}
                style={{ borderColor: isActive ? tile.accent : undefined }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-base leading-none" style={{ color: tile.accent }}>
                    {tile.icon}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${isActive ? "animate-pulse" : "opacity-30"}`}
                    style={{ backgroundColor: tile.accent }}
                  />
                </div>
                <div className="text-xs font-black uppercase tracking-wider text-[#F5E6D3]">
                  {tile.title}
                </div>
                <div className="text-[10px] text-[#B88252] truncate">{tile.sub}</div>
              </button>
            </SandDustBlock>
          );
        })}
      </div>

      {/* Main Compact Map + Route Classification Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(330px,510px)_1fr] gap-5 items-start">
        {/* LEFT: Compact 100×100 Tactical Map */}
        <SandDustBlock dustIntensity={0.8} bleed={36} className="w-full">
          <div
            className="relative rounded-2xl p-4 border-2 shadow-[0_22px_50px_rgba(0,0,0,0.72)]"
            style={{
              background: "linear-gradient(160deg, #241710 0%, #160F0A 65%, #120B08 100%)",
              borderColor: "rgba(184, 130, 82, 0.55)",
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-mono font-bold tracking-[0.16em] uppercase text-[#F5E6D3]">
                100×100 · {LAYER_TILES.find((t) => t.id === activeLayer)?.title}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${
                  world.isLive
                    ? "border-emerald-500/50 text-emerald-300 bg-emerald-950/60"
                    : "border-amber-500/50 text-amber-300 bg-amber-950/60"
                }`}
              >
                {world.isLive ? "LIVE API" : "PREVIEW"}
              </span>
            </div>

            {/* X-axis */}
            <div className="pl-6 pr-1 flex justify-between text-[9px] font-mono text-[#B88252]/80 mb-1">
              <span>00</span>
              <span>25</span>
              <span>50 (HQ)</span>
              <span>75</span>
              <span>99</span>
            </div>

            <div className="flex items-stretch gap-1.5">
              <div className="flex flex-col justify-between text-[9px] font-mono text-[#B88252]/80 py-0.5 w-5 text-right select-none">
                <span>00</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>99</span>
              </div>

              <div
                className="relative flex-1 aspect-square rounded-lg overflow-hidden border-2 border-[#3C2617] cursor-crosshair shadow-inner"
                onMouseMove={handlePointerMove}
                onMouseLeave={handlePointerLeave}
              >
                <canvas
                  ref={staticCanvasRef}
                  className="block w-full h-full"
                  style={{ imageRendering: "pixelated" }}
                />
                <canvas
                  ref={fxCanvasRef}
                  className="pointer-events-none absolute inset-0 w-full h-full"
                />

                {/* Corner targeting brackets */}
                <div className="pointer-events-none absolute top-1.5 left-1.5 w-4 h-4 border-t-2 border-l-2 border-[#F6C453]/80" />
                <div className="pointer-events-none absolute top-1.5 right-1.5 w-4 h-4 border-t-2 border-r-2 border-[#F6C453]/80" />
                <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-4 h-4 border-b-2 border-l-2 border-[#3EC3E3]/80" />
                <div className="pointer-events-none absolute bottom-1.5 right-1.5 w-4 h-4 border-b-2 border-r-2 border-[#3EC3E3]/80" />
              </div>
            </div>

            {/* Hover Telemetry Strip */}
            <div className="mt-3 px-3 py-1.5 rounded-lg bg-black/45 border border-[#9B683C]/30 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              {hoveredCell ? (
                <>
                  <span className="text-[#FFE7A3] font-bold">
                    ({String(hoveredCell.x).padStart(2, "0")}, {String(hoveredCell.y).padStart(2, "0")})
                  </span>
                  <span className="text-[#F5E6D3]">
                    W <b className="text-[#F26B3A]">{Math.round(hoveredCell.risk * 100)}%</b> · S{" "}
                    <b className="text-[#F7CC4F]">{Math.round(hoveredCell.spice * 100)}%</b> · H₂O{" "}
                    <b className="text-[#38BDF8]">{Math.round(hoveredCell.water * 100)}%</b> · ROCK{" "}
                    <b className="text-[#34D399]">{Math.round(hoveredCell.rock * 100)}%</b>
                  </span>
                </>
              ) : (
                <span className="text-[#B88252]/85">
                  Hover any sector block to inspect Worm, Spice, Water &amp; Safe Rock %
                </span>
              )}
            </div>
          </div>
        </SandDustBlock>

        {/* RIGHT: Pointer Key, Layer Explanation & Classified Routes Table */}
        <div className="flex flex-col gap-3.5">
          {/* Layer Explanation & Pointer Key */}
          <SandDustBlock dustIntensity={0.6} bleed={24}>
            <div className="bg-[#241812] rounded-xl p-4 border border-[#9B683C]/45 shadow-lg">
              <p className="text-xs text-[#DCC7B0] leading-relaxed mb-3">
                {LAYER_DESCRIPTIONS[activeLayer]}
              </p>

              {/* Distinct Pointer Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-[#9B683C]/25 text-[10px] font-mono text-[#F5E6D3]">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-white border-2 border-[#E07A2C] inline-block" />
                  <b>HQ · YOU</b> (50,50)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#F7CC4F] text-sm leading-none">◆</span>
                  <b>Spice</b> ({world.spicePoints.length})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#EF4444] text-xs leading-none">▲</span>
                  <b>Worms</b> ({world.wormPoints.length})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#38BDF8] text-xs leading-none">💧</span>
                  <b>Water</b> ({world.waterPoints.length})
                </span>
              </div>

              {/* Layer coverage mini-stats */}
              <div className="grid grid-cols-4 gap-2 mt-3">
                <div className="bg-[#150E0A] rounded-lg px-2 py-1.5 border border-[#9B683C]/20 text-center">
                  <div className="text-[11px] font-black font-mono text-[#38BDF8]">{world.summary.waterPct}%</div>
                  <div className="text-[8px] font-mono uppercase text-[#B88252]">Water</div>
                </div>
                <div className="bg-[#150E0A] rounded-lg px-2 py-1.5 border border-[#9B683C]/20 text-center">
                  <div className="text-[11px] font-black font-mono text-[#F7CC4F]">{world.summary.spicePct}%</div>
                  <div className="text-[8px] font-mono uppercase text-[#B88252]">Spice</div>
                </div>
                <div className="bg-[#150E0A] rounded-lg px-2 py-1.5 border border-[#9B683C]/20 text-center">
                  <div className="text-[11px] font-black font-mono text-[#F26B3A]">{world.summary.dangerPct}%</div>
                  <div className="text-[8px] font-mono uppercase text-[#B88252]">Danger</div>
                </div>
                <div className="bg-[#150E0A] rounded-lg px-2 py-1.5 border border-[#9B683C]/20 text-center">
                  <div className="text-[11px] font-black font-mono text-[#34D399]">{world.summary.rockPct}%</div>
                  <div className="text-[8px] font-mono uppercase text-[#B88252]">Safe Rock</div>
                </div>
              </div>
            </div>
          </SandDustBlock>

          {/* Route Classification Filters + Live Table */}
          <SandDustBlock dustIntensity={0.6} bleed={24}>
            <div className="bg-[#241812] rounded-xl p-4 border border-[#9B683C]/45 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3 className="text-[11px] font-black uppercase tracking-[0.16em] text-[#FFE7A3]">
                  Classified Routes to Spice ({tableRoutes.length})
                </h3>
                {selectedRouteId && (
                  <button
                    type="button"
                    onClick={() => setSelectedRouteId(null)}
                    className="text-[10px] font-mono text-[#3EC3E3] hover:underline cursor-pointer"
                  >
                    Show All
                  </button>
                )}
              </div>

              {/* Classification Pills */}
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {ROUTE_FILTERS.map((rf) => {
                  const active = routeFilter === rf.id;
                  return (
                    <button
                      key={rf.id}
                      type="button"
                      onClick={() => {
                        setRouteFilter(rf.id);
                        setSelectedRouteId(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase border transition-all cursor-pointer ${
                        active ? "bg-black/60 text-white" : "bg-[#150E0A] text-[#B88252] border-[#9B683C]/30"
                      }`}
                      style={{ borderColor: active ? rf.color : undefined, color: active ? rf.color : undefined }}
                    >
                      {rf.id !== "all" && "● "}
                      {rf.label}
                    </button>
                  );
                })}
              </div>

              {/* Spice Site Filter Chips */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSpice("all");
                    setSelectedRouteId(null);
                  }}
                  className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border cursor-pointer ${
                    selectedSpice === "all"
                      ? "border-[#F7CC4F] text-[#F7CC4F] bg-[#F7CC4F]/15"
                      : "border-[#9B683C]/30 text-[#B88252] bg-[#150E0A]"
                  }`}
                >
                  All Sites
                </button>
                {world.spicePoints.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpice(sp.id);
                      setSelectedRouteId(null);
                    }}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border cursor-pointer ${
                      selectedSpice === sp.id
                        ? "border-[#F7CC4F] text-[#F7CC4F] bg-[#F7CC4F]/15"
                        : "border-[#9B683C]/30 text-[#B88252] bg-[#150E0A]"
                    }`}
                  >
                    ◆ {sp.id}
                  </button>
                ))}
              </div>

              {/* Scrollable Classified Routes List */}
              <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
                {tableRoutes.map((rt) => {
                  const isPicked = selectedRouteId === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setSelectedRouteId(isPicked ? null : rt.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isPicked
                          ? "bg-black/65 shadow-md"
                          : "bg-[#150E0A] border-[#9B683C]/25 hover:border-[#9B683C]/65"
                      }`}
                      style={{ borderColor: isPicked ? rt.color : undefined }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: rt.color, boxShadow: `0 0 8px ${rt.color}` }}
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#F5E6D3] truncate">
                            HQ → {rt.spiceId}{" "}
                            <span
                              className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ml-1"
                              style={{ backgroundColor: `${rt.color}22`, color: rt.color }}
                            >
                              {rt.cls === "low" ? "Low-Risk" : rt.cls}
                            </span>
                          </div>
                          <div className="text-[9px] font-mono text-[#B88252]">
                            Target ({rt.target[0]}, {rt.target[1]}) · Yield {rt.yieldScore}%
                          </div>
                        </div>
                      </div>

                      <div className="text-right text-[9px] font-mono shrink-0">
                        <div className="text-[#F5E6D3] font-bold">{rt.distance} km</div>
                        <div className="text-[#B88252]">
                          Risk <b style={{ color: rt.avgRiskPct > 45 ? "#F26B3A" : rt.avgRiskPct > 25 ? "#F7CC4F" : "#34D399" }}>{rt.avgRiskPct}%</b> · {rt.waterCost}L
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </SandDustBlock>
        </div>
      </div>
    </div>
  );
};

export default GridCanvas;
