import React, { useRef, useEffect, useState } from "react";
import SandDustBlock from "./SandDustBlock";
import { GRID_RES, CENTER } from "../utils/tacticalMapEngine";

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

const drawHexagon = (ctx, x, y, r, fill, stroke) => {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.8;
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
  ctx.lineWidth = 1.4;
  ctx.stroke();
};

const drawArrow = (ctx, x1, y1, x2, y2, color, dashOffset = 0, width = 2) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash([5, 4]);
  ctx.lineDashOffset = dashOffset;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - 0.5), y2 - head * Math.sin(angle - 0.5));
  ctx.lineTo(x2 - head * Math.cos(angle + 0.5), y2 - head * Math.sin(angle + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawTag = (ctx, x, y, text, color) => {
  ctx.font = "bold 9px ui-monospace, monospace";
  const w = ctx.measureText(text).width + 8;
  const h = 13;
  const tx = Math.max(2, Math.min(500 - w - 2, x - w / 2));
  const ty = Math.max(2, Math.min(500 - h - 2, y));
  ctx.fillStyle = "rgba(12, 8, 6, 0.9)";
  ctx.fillRect(tx, ty, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx, ty, w, h);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx + w / 2, ty + h / 2 + 0.5);
};

const getCellColor = (mode, worm, spice, water, rock, clan) => {
  if (mode === "worms") {
    if (worm > 0.8) return "#C93221";
    if (worm > 0.56) return "#E57327";
    if (worm > 0.3) return "#925B28";
    return "#4A331F";
  }
  if (mode === "clans") {
    if (clan > 0.68) return "#7F1D3A";
    if (clan > 0.44) return "#4C1D4B";
    if (clan > 0.24) return "#27213B";
    if (rock > 0.65) return "#1E3330";
    return "#1A1412";
  }
  if (mode === "routes") {
    if (worm > 0.8) return "#8F261A";
    if (worm > 0.56) return "#9E4C1B";
    if (rock > 0.62) return "#1E4239";
    if (spice > 0.65) return "#7C5E1B";
    if (clan > 0.62) return "#4B213A";
    return "#2F2116";
  }
  // Global map: crisp balanced tactical desert base so every pointer & route pops
  if (worm > 0.8) return "#A92B1D";
  if (worm > 0.56) return "#C25E1F";
  if (worm > 0.32) return "#744922";
  if (clan > 0.68) return "#5A2444";
  if (spice > 0.68) return "#8B6920";
  if (water > 0.68) return "#154A66";
  if (rock > 0.7) return "#27473F";
  return "#352518";
};

const TacticalCanvas = ({
  world,
  mode = "global", // 'global' | 'clans' | 'worms' | 'routes'
  visibleRoutes = [],
  selectedRouteId = null,
  selectedClanId = null,
  selectedWormId = null,
  selectedSpiceId = null,
  title = "100×100 Tactical Grid",
}) => {
  const staticCanvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const hoveredRef = useRef(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  const MAP_PX = 500;
  const CELL_PX = MAP_PX / GRID_RES;

  // Render static crisp 100×100 grid tiles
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
          mode,
          world.wormRisk[idx],
          world.spiceDensity[idx],
          world.waterMap[idx],
          world.rockShield[idx],
          world.clanThreat[idx]
        );
        ctx.fillRect(x * CELL_PX + gap * 0.5, y * CELL_PX + gap * 0.5, CELL_PX - gap, CELL_PX - gap);
      }
    }

    // 10×10 macro-quadrant gridlines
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

    // Faint crosshair through center HQ (50, 50)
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
  }, [world, mode, CELL_PX]);

  // Dynamic overlay canvas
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

    const showRoutes = mode === "global" || mode === "routes";
    const showWorms = mode === "global" || mode === "worms" || mode === "routes";
    const showClans = mode === "global" || mode === "clans" || mode === "routes";
    const showSpice = mode === "global" || mode === "routes";
    const showWater = mode === "global";

    const renderFX = (now) => {
      ctx.clearRect(0, 0, MAP_PX, MAP_PX);
      const dashOffset = prefersReduced ? 0 : -(now * 0.02);

      // 1) Classified A* Routes
      if (showRoutes && visibleRoutes.length > 0) {
        const order = { low: 0, medium: 1, greedy: 2 };
        const sorted = [...visibleRoutes].sort((a, b) => order[a.cls] - order[b.cls]);
        sorted.forEach((rt) => {
          if (rt.path.length < 2) return;
          const isPicked = selectedRouteId === rt.id;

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
          ctx.globalAlpha = isPicked ? 1 : selectedRouteId ? 0.16 : 0.9;
          ctx.lineWidth = isPicked ? 4.4 : rt.cls === "medium" ? 2.6 : 2.2;
          ctx.shadowColor = rt.color;
          ctx.shadowBlur = isPicked ? 14 : 6;
          if (rt.cls === "greedy") {
            ctx.setLineDash([7, 4]);
            ctx.lineDashOffset = dashOffset;
          } else if (rt.cls === "low") {
            ctx.setLineDash([3, 3]);
            ctx.lineDashOffset = -dashOffset * 0.65;
          } else {
            ctx.setLineDash([]);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          if (!prefersReduced && (isPicked || visibleRoutes.length <= 9 || rt.cls === "medium")) {
            const phase = (now * 0.00018 + (rt.cls === "greedy" ? 0.25 : rt.cls === "low" ? 0.55 : 0)) % 1;
            const pt = rt.path[Math.floor(phase * (rt.path.length - 1))];
            ctx.save();
            ctx.fillStyle = "#FFFFFF";
            ctx.shadowColor = rt.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc((pt[0] + 0.5) * CELL_PX, (pt[1] + 0.5) * CELL_PX, isPicked ? 4.2 : 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      }

      // 2) Off-World Clan Camps & Animated Movement Vectors
      if (showClans) {
        world.clans.forEach((cl) => {
          const px = (cl.x + 0.5) * CELL_PX;
          const py = (cl.y + 0.5) * CELL_PX;
          const tx = (cl.tx + 0.5) * CELL_PX;
          const ty = (cl.ty + 0.5) * CELL_PX;
          const isFocus = selectedClanId === cl.id;

          if (mode === "clans" || isFocus) {
            drawArrow(ctx, px, py, tx, ty, cl.color, dashOffset * 0.7, isFocus ? 3 : 2);
            // Patrol threat radius
            ctx.save();
            ctx.strokeStyle = `${cl.color}55`;
            ctx.fillStyle = `${cl.color}18`;
            ctx.lineWidth = isFocus ? 2 : 1.2;
            ctx.beginPath();
            ctx.arc(px, py, isFocus ? 28 : 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.shadowColor = cl.color;
          ctx.shadowBlur = isFocus ? 18 : 10;
          drawHexagon(ctx, px, py, isFocus ? 10.5 : mode === "clans" ? 9 : 6.8, cl.color, "#FFF4E4");
          ctx.restore();
          if (mode === "clans" || mode === "global" || isFocus) {
            drawTag(ctx, px, py + 11, mode === "clans" ? cl.name.split(" ")[1] || cl.id : cl.id, cl.color);
          }
        });
      }

      // 3) Worm Breach Zones & Predicted Movement Arrows
      if (showWorms) {
        const pulse = (now * 0.0006) % 1;
        world.worms.forEach((w) => {
          const px = (w.x + 0.5) * CELL_PX;
          const py = (w.y + 0.5) * CELL_PX;
          const tx = (w.tx + 0.5) * CELL_PX;
          const ty = (w.ty + 0.5) * CELL_PX;
          const isFocus = selectedWormId === w.id;

          if (mode === "worms" || isFocus) {
            drawArrow(ctx, px, py, tx, ty, "#FF6B4A", dashOffset * 0.85, isFocus ? 3.2 : 2.2);
          }

          ctx.save();
          ctx.strokeStyle = `rgba(255, 78, 52, ${(1 - pulse) * (mode === "worms" || isFocus ? 0.8 : 0.55)})`;
          ctx.lineWidth = isFocus ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 7 + pulse * (mode === "worms" ? 30 : 22), 0, Math.PI * 2);
          ctx.stroke();

          ctx.shadowColor = "#E03B2A";
          ctx.shadowBlur = isFocus ? 18 : 12;
          drawTriangle(ctx, px, py, isFocus ? 10.5 : 8, "#EF4444", "#FFF4E4");
          ctx.restore();
          drawTag(ctx, px, py - 21, `${w.id}${mode === "worms" ? ` ${w.heading}` : ""}`, "#FF8A75");
        });
      }

      // 4) Water Basins
      if (showWater) {
        world.waterPoints.forEach((wp) => {
          const px = (wp.x + 0.5) * CELL_PX;
          const py = (wp.y + 0.5) * CELL_PX;
          ctx.save();
          ctx.shadowColor = "#38BDF8";
          ctx.shadowBlur = 10;
          drawDroplet(ctx, px, py, 6.8, "#38BDF8", "#0B2434");
          ctx.restore();
          drawTag(ctx, px, py + 10, wp.id, "#7DD3FC");
        });
      }

      // 5) Spice Veins
      if (showSpice) {
        world.spicePoints.forEach((sp) => {
          const px = (sp.x + 0.5) * CELL_PX;
          const py = (sp.y + 0.5) * CELL_PX;
          const isPicked = selectedSpiceId === sp.id;
          ctx.save();
          if (isPicked) {
            ctx.strokeStyle = "#FFE7A3";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(px, py, 14, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.shadowColor = "#F7CC4F";
          ctx.shadowBlur = isPicked ? 18 : 12;
          drawDiamond(ctx, px, py, isPicked ? 9.5 : 7.8, "#F7CC4F", "#1B1209");
          ctx.restore();
          drawTag(ctx, px, py - 21, sp.id, "#FFE7A3");
        });
      }

      // 6) Our Center HQ at (50, 50)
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
      ctx.arc(hqPx, hqPy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#E07A2C";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = "#120E0B";
      ctx.beginPath();
      ctx.arc(hqPx, hqPy, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawTag(ctx, hqPx, hqPy + 11, "HQ · YOU", "#FFFFFF");

      // 7) Subtle radar sweep on Worms & Global
      if (!prefersReduced && (mode === "worms" || mode === "clans")) {
        const angle = (now * 0.00085) % (Math.PI * 2);
        const r = MAP_PX * 0.72;
        ctx.save();
        ctx.translate(hqPx, hqPy);
        ctx.rotate(angle);
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
        grad.addColorStop(0, mode === "worms" ? "rgba(239,68,68,0.16)" : "rgba(192,132,252,0.16)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -0.32, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 8) Hover crosshair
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

      if (!prefersReduced) rafId = requestAnimationFrame(renderFX);
    };

    rafId = requestAnimationFrame(renderFX);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [world, mode, visibleRoutes, selectedRouteId, selectedClanId, selectedWormId, selectedSpiceId, CELL_PX]);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(GRID_RES - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * GRID_RES)));
    const y = Math.min(GRID_RES - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * GRID_RES)));
    const idx = y * GRID_RES + x;
    const cell = {
      x,
      y,
      worm: world.wormRisk[idx],
      spice: world.spiceDensity[idx],
      water: world.waterMap[idx],
      clan: world.clanThreat[idx],
    };
    hoveredRef.current = cell;
    setHoveredCell(cell);
  };

  const handlePointerLeave = () => {
    hoveredRef.current = null;
    setHoveredCell(null);
  };

  return (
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
            {title}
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
            <div className="pointer-events-none absolute top-1.5 left-1.5 w-4 h-4 border-t-2 border-l-2 border-[#F6C453]/80" />
            <div className="pointer-events-none absolute top-1.5 right-1.5 w-4 h-4 border-t-2 border-r-2 border-[#F6C453]/80" />
            <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-4 h-4 border-b-2 border-l-2 border-[#3EC3E3]/80" />
            <div className="pointer-events-none absolute bottom-1.5 right-1.5 w-4 h-4 border-b-2 border-r-2 border-[#3EC3E3]/80" />
          </div>
        </div>

        <div className="mt-3 px-3 py-1.5 rounded-lg bg-black/45 border border-[#9B683C]/30 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
          {hoveredCell ? (
            <>
              <span className="text-[#FFE7A3] font-bold">
                ({String(hoveredCell.x).padStart(2, "0")}, {String(hoveredCell.y).padStart(2, "0")})
              </span>
              <span className="text-[#F5E6D3]">
                W <b className="text-[#F26B3A]">{Math.round(hoveredCell.worm * 100)}%</b> · S{" "}
                <b className="text-[#F7CC4F]">{Math.round(hoveredCell.spice * 100)}%</b> · H₂O{" "}
                <b className="text-[#38BDF8]">{Math.round(hoveredCell.water * 100)}%</b> · CLAN{" "}
                <b className="text-[#C084FC]">{Math.round(hoveredCell.clan * 100)}%</b>
              </span>
            </>
          ) : (
            <span className="text-[#B88252]/85">
              Hover any of the 10,000 blocks to inspect Worm, Spice, Water &amp; Clan threat %
            </span>
          )}
        </div>
      </div>
    </SandDustBlock>
  );
};

export default TacticalCanvas;
