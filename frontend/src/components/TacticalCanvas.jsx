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

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mixRGB = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const getSmoothCellRGB = (mode, worm, spice, water, rock, clan) => {
  if (mode === "worms") {
    let col = mixRGB([56, 38, 24], [146, 91, 40], clamp01(worm * 1.45));
    if (worm > 0.42) col = mixRGB(col, [229, 115, 39], clamp01((worm - 0.42) / 0.34));
    if (worm > 0.72) col = mixRGB(col, [198, 42, 30], clamp01((worm - 0.72) / 0.28));
    return col;
  }
  if (mode === "clans") {
    let col = mixRGB([26, 20, 18], [30, 51, 48], clamp01((rock - 0.4) * 1.6));
    if (clan > 0.1) col = mixRGB(col, [58, 34, 72], clamp01((clan - 0.1) / 0.35));
    if (clan > 0.4) col = mixRGB(col, [127, 29, 58], clamp01((clan - 0.4) / 0.42));
    return col;
  }
  if (mode === "routes") {
    let col = mixRGB([47, 33, 22], [30, 66, 57], clamp01((rock - 0.38) * 1.6));
    if (spice > 0.35) col = mixRGB(col, [132, 98, 28], clamp01((spice - 0.35) / 0.45));
    if (clan > 0.35) col = mixRGB(col, [86, 34, 64], clamp01((clan - 0.35) / 0.45));
    if (worm > 0.42) col = mixRGB(col, [168, 76, 28], clamp01((worm - 0.42) / 0.36));
    if (worm > 0.72) col = mixRGB(col, [148, 36, 24], clamp01((worm - 0.72) / 0.28));
    return col;
  }
  // Global map: silky smooth continuous Arrakis terrain & heat blending
  let col = mixRGB([52, 36, 24], [39, 71, 63], clamp01((rock - 0.42) * 1.55));
  if (water > 0.35) col = mixRGB(col, [21, 78, 108], clamp01((water - 0.35) / 0.45));
  if (spice > 0.35) col = mixRGB(col, [148, 110, 32], clamp01((spice - 0.35) / 0.45));
  if (clan > 0.38) col = mixRGB(col, [96, 36, 72], clamp01((clan - 0.38) / 0.42));
  if (worm > 0.32) col = mixRGB(col, [168, 86, 32], clamp01((worm - 0.32) / 0.38));
  if (worm > 0.68) col = mixRGB(col, [176, 44, 30], clamp01((worm - 0.68) / 0.32));
  return col;
};

const TacticalCanvas = ({
  world,
  mode = "global", // 'global' | 'clans' | 'worms' | 'routes'
  visibleRoutes = [],
  selectedRouteId = null,
  selectedClanId = null,
  selectedWormId = null,
  selectedSpiceId = null,
  onPointerClick = null,
  title = "100×100 Tactical Grid",
}) => {
  const staticCanvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const hoveredRef = useRef(null);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [hoveredPointer, setHoveredPointer] = useState(null);

  const MAP_PX = 500;
  const CELL_PX = MAP_PX / GRID_RES;

  // Render smooth, blockless topographic terrain field
  useEffect(() => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = MAP_PX * dpr;
    canvas.height = MAP_PX * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1) Write continuous RGB field into a 100×100 offscreen canvas
    const fieldCanvas = document.createElement("canvas");
    fieldCanvas.width = GRID_RES;
    fieldCanvas.height = GRID_RES;
    const fCtx = fieldCanvas.getContext("2d");
    const img = fCtx.createImageData(GRID_RES, GRID_RES);
    const data = img.data;

    for (let y = 0; y < GRID_RES; y++) {
      for (let x = 0; x < GRID_RES; x++) {
        const idx = y * GRID_RES + x;
        const p = idx * 4;
        const worm = world.wormRisk[idx];
        const spice = world.spiceDensity[idx];
        const water = world.waterMap[idx];
        const rock = world.rockShield[idx];
        const clan = world.clanThreat[idx];
        const rgb = getSmoothCellRGB(mode, worm, spice, water, rock, clan);

        // Subtle topographic contour shading for organic dune relief
        const elev = mode === "worms" ? worm : mode === "clans" ? clan : worm * 0.55 + rock * 0.45;
        const band = Math.sin(elev * Math.PI * 10);
        const contourShade = band > 0.92 ? 12 : band < -0.92 ? -8 : 0;

        data[p] = Math.min(255, Math.max(0, Math.round(rgb[0] + contourShade)));
        data[p + 1] = Math.min(255, Math.max(0, Math.round(rgb[1] + contourShade * 0.85)));
        data[p + 2] = Math.min(255, Math.max(0, Math.round(rgb[2] + contourShade * 0.7)));
        data[p + 3] = 255;
      }
    }
    fCtx.putImageData(img, 0, 0);

    // 2) Upscale with high-quality smoothing + soft desert blur for a completely blockless look
    ctx.fillStyle = "#140D09";
    ctx.fillRect(0, 0, MAP_PX, MAP_PX);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.filter = "blur(2.2px)";
    ctx.drawImage(fieldCanvas, -4, -4, MAP_PX + 8, MAP_PX + 8);
    ctx.filter = "none";
    ctx.restore();

    // Subtle soft radial vignette so the terrain blends into the frame
    const vig = ctx.createRadialGradient(MAP_PX / 2, MAP_PX / 2, MAP_PX * 0.28, MAP_PX / 2, MAP_PX / 2, MAP_PX * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(10,7,5,0.42)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, MAP_PX, MAP_PX);

    // Ultra-subtle quadrant guide lines (keeps tactical feel without blocky cells)
    ctx.strokeStyle = "rgba(245, 230, 211, 0.08)";
    ctx.lineWidth = 0.7;
    for (let g = 25; g < GRID_RES; g += 25) {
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
    ctx.strokeStyle = "rgba(255, 231, 163, 0.16)";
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

  const findPointerHit = (mx, my) => {
    const showWorms = mode === "global" || mode === "worms" || mode === "routes";
    const showClans = mode === "global" || mode === "clans" || mode === "routes";
    const showSpice = mode === "global" || mode === "routes";
    const showWater = mode === "global";

    const candidates = [];

    // HQ always visible
    candidates.push({
      id: "HQ",
      type: "HQ",
      badge: "SIETCH HQ",
      title: "Central Command Base",
      color: "#FFE7A3",
      px: (CENTER[0] + 0.5) * CELL_PX,
      py: (CENTER[1] + 0.5) * CELL_PX,
      r: 18,
      coords: `(${CENTER[0]}, ${CENTER[1]})`,
      rows: [
        ["Population", `${world.population.total.toLocaleString()}`],
        ["Morale", `${world.population.moralePct}%`],
        ["Daily Water", `${world.population.dailyWaterUseL.toLocaleString()} L`],
        ["Grid Danger", `${world.summary.dangerPct}%`],
      ],
    });

    if (showSpice) {
      world.spicePoints.forEach((sp) => {
        const spRoutes = world.routes.filter((rt) => rt.spiceId === sp.id);
        const best = spRoutes.find((r) => r.cls === "low") || spRoutes[0];
        candidates.push({
          id: sp.id,
          type: "SPICE",
          badge: "SPICE VEIN",
          title: sp.id,
          color: "#F7CC4F",
          px: (sp.x + 0.5) * CELL_PX,
          py: (sp.y + 0.5) * CELL_PX,
          r: 17,
          coords: `(${sp.x}, ${sp.y})`,
          rows: [
            ["Density", `${Math.round(sp.val * 100)}%`],
            ["Est. Yield", best ? `${best.spiceKg} kg` : "—"],
            ["Routes", `${spRoutes.length} mapped`],
            ["Safest ETA", best ? `~${best.etaMin} min` : "—"],
          ],
        });
      });
    }

    if (showWorms) {
      world.worms.forEach((w) => {
        candidates.push({
          id: w.id,
          type: "WORM",
          badge: w.severity,
          title: `${w.id} · ${w.name}`,
          color: "#FF6B4A",
          px: (w.x + 0.5) * CELL_PX,
          py: (w.y + 0.5) * CELL_PX,
          r: 18,
          coords: `(${w.x}, ${w.y}) → (${w.tx}, ${w.ty})`,
          rows: [
            ["Length", `${w.lengthM} m`],
            ["Heading", `${w.heading} · ${w.speedKmh} km/h`],
            ["Intensity", `${Math.round(w.val * 100)}%`],
            ["HQ ETA", `~${w.etaMin} min`],
          ],
          note: `Action: ${w.action}`,
        });
      });
    }

    if (showClans) {
      world.clans.forEach((cl) => {
        candidates.push({
          id: cl.id,
          type: "CLAN",
          badge: cl.stance,
          title: cl.name,
          color: cl.color,
          px: (cl.x + 0.5) * CELL_PX,
          py: (cl.y + 0.5) * CELL_PX,
          r: 18,
          coords: `(${cl.x}, ${cl.y}) · ${cl.origin}`,
          rows: [
            ["Army", `${cl.army.toLocaleString()}`],
            ["War Risk", `${cl.warChancePct}%`],
            ["Our Win %", `${cl.winChancePct}%`],
            ["ETA", `~${cl.etaHours}h`],
          ],
          note: cl.techTier,
        });
      });
    }

    if (showWater) {
      world.waterPoints.forEach((wp) => {
        const dist = Math.round(Math.hypot(wp.x - CENTER[0], wp.y - CENTER[1]));
        candidates.push({
          id: wp.id,
          type: "WATER",
          badge: "WATER BASIN",
          title: wp.id,
          color: "#38BDF8",
          px: (wp.x + 0.5) * CELL_PX,
          py: (wp.y + 0.5) * CELL_PX,
          r: 17,
          coords: `(${wp.x}, ${wp.y})`,
          rows: [
            ["Moisture", `${Math.round(wp.val * 100)}%`],
            ["Distance HQ", `${dist} km`],
          ],
        });
      });
    }

    let closest = null;
    let bestDist = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const d = Math.hypot(mx - c.px, my - c.py);
      if (d <= c.r && d < bestDist) {
        bestDist = d;
        closest = c;
      }
    }
    return closest;
  };

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const x = Math.min(GRID_RES - 1, Math.max(0, Math.floor(relX * GRID_RES)));
    const y = Math.min(GRID_RES - 1, Math.max(0, Math.floor(relY * GRID_RES)));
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

    const hit = findPointerHit(relX * MAP_PX, relY * MAP_PX);
    if (hit) {
      setHoveredPointer({
        ...hit,
        pctX: (hit.px / MAP_PX) * 100,
        pctY: (hit.py / MAP_PX) * 100,
      });
    } else {
      setHoveredPointer(null);
    }
  };

  const handlePointerLeave = () => {
    hoveredRef.current = null;
    setHoveredCell(null);
    setHoveredPointer(null);
  };

  const handleMapClick = (e) => {
    if (!onPointerClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const hit = findPointerHit(relX * MAP_PX, relY * MAP_PX);
    if (hit) {
      onPointerClick(hit);
    }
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
            className={`relative flex-1 aspect-square rounded-lg overflow-hidden border-2 border-[#3C2617] shadow-inner ${
              hoveredPointer ? "cursor-pointer" : "cursor-crosshair"
            }`}
            onMouseMove={handlePointerMove}
            onMouseLeave={handlePointerLeave}
            onClick={handleMapClick}
          >
            <canvas
              ref={staticCanvasRef}
              className="block w-full h-full"
            />
            <canvas
              ref={fxCanvasRef}
              className="pointer-events-none absolute inset-0 w-full h-full"
            />
            {hoveredPointer && (
              <div
                className="pointer-events-none absolute z-30 w-48 rounded-lg bg-[#140D09]/95 backdrop-blur-md border shadow-[0_12px_28px_rgba(0,0,0,0.85)] p-2.5 text-[10px] font-mono transition-all duration-75"
                style={{
                  borderColor: hoveredPointer.color,
                  left: hoveredPointer.pctX > 55 ? undefined : `calc(${hoveredPointer.pctX}% + 12px)`,
                  right: hoveredPointer.pctX > 55 ? `calc(${100 - hoveredPointer.pctX}% + 12px)` : undefined,
                  top: hoveredPointer.pctY > 62 ? undefined : `calc(${hoveredPointer.pctY}% + 10px)`,
                  bottom: hoveredPointer.pctY > 62 ? `calc(${100 - hoveredPointer.pctY}% + 10px)` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span
                    className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider text-black"
                    style={{ backgroundColor: hoveredPointer.color }}
                  >
                    {hoveredPointer.badge}
                  </span>
                  <span className="text-[9px] text-[#B88252]">{hoveredPointer.coords}</span>
                </div>
                <div className="text-[11px] font-black text-[#F5E6D3] leading-tight mb-1.5">
                  {hoveredPointer.title}
                </div>
                <div className="space-y-0.5 border-t border-[#9B683C]/25 pt-1.5">
                  {hoveredPointer.rows.map(([label, val]) => (
                    <div key={label} className="flex justify-between gap-2 text-[9px]">
                      <span className="text-[#B88252]">{label}</span>
                      <span className="font-bold text-[#F5E6D3]">{val}</span>
                    </div>
                  ))}
                </div>
                {hoveredPointer.note && (
                  <div className="mt-1.5 pt-1 border-t border-[#9B683C]/20 text-[9px] text-[#FFE7A3]/90 leading-snug">
                    {hoveredPointer.note}
                  </div>
                )}
              </div>
            )}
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
              Hover any pointer (HQ, Worm, Clan, Spice, Water) for a detail popup
            </span>
          )}
        </div>
      </div>
    </SandDustBlock>
  );
};

export default TacticalCanvas;
