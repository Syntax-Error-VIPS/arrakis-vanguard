import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import TacticalCanvas from "./TacticalCanvas";
import ClansPanel from "./ClansPanel";
import ResourcesPanel from "./ResourcesPanel";
import WormAlertsPanel from "./WormAlertsPanel";
import RoutePlannerPanel from "./RoutePlannerPanel";
import SandDustBlock from "./SandDustBlock";
import { buildTacticalWorld } from "../utils/tacticalMapEngine";

const MODULES = [
  { id: "global", code: "M01", title: "Global Map", sub: "All Sectors, Pointers & Routes" },
  { id: "clans", code: "M02", title: "Off-World Clans", sub: "Camps, Tech & War Risk" },
  { id: "resources", code: "M03", title: "Resource Mgmt", sub: "People, Water & Bulletins" },
  { id: "worms", code: "M04", title: "Worm Alert Zone", sub: "Breach Radar & Predictions" },
  { id: "routes", code: "M05", title: "Route Planner", sub: "Greedy, Medium & Low-Risk" },
];

// Evenly spaced along the top semi-circle (180° left → 270° top → 360° right)
const TILE_ANGLES = [186, 228, 270, 312, 354];

// Single pass across the top semi-circle, then dissolve away right after passing the last block
const START_ANGLE = 166;
const END_ANGLE = 368;
const SPEED_DEG_PER_SEC = 29; // ~6.2s across the 180° arch
const DISSOLVE_DURATION_MS = 1150;

const getArchPoint = (angleDeg, cx, cy, rx, ry) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * rx,
    y: cy + Math.sin(rad) * ry,
  };
};

const computeStageMetrics = (w) => {
  const width = Math.max(360, w);
  const cardW = Math.min(164, Math.max(92, width * 0.132));
  const cardH = Math.round(cardW * 0.82);
  const wormHeadR = Math.max(34, Math.min(56, cardW * 0.35));
  const sidePad = Math.max(22, Math.min(48, width * 0.04));
  const rx = Math.max(130, (width - cardW - sidePad * 2) / 2);
  const ry = Math.max(125, Math.min(238, rx * 0.48));
  const topPad = Math.max(cardH / 2 + 24, wormHeadR + 24);
  const cx = width / 2;
  const cy = topPad + ry;
  const height = Math.ceil(cy + Math.max(cardH / 2, wormHeadR) + 46);
  return { width, height, cardW, cardH, wormHeadR, cx, cy, rx, ry };
};

const drawColossalWormSegment = (ctx, x, y, tangent, radius, index, total, alpha) => {
  if (alpha <= 0.005) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tangent);
  ctx.globalAlpha = alpha;

  if (index === 0) {
    const grad = ctx.createRadialGradient(
      -radius * 0.18,
      -radius * 0.18,
      radius * 0.12,
      0,
      0,
      radius * 1.15
    );
    grad.addColorStop(0, "#E2A96B");
    grad.addColorStop(0.45, "#A87040");
    grad.addColorStop(0.82, "#5B381E");
    grad.addColorStop(1, "#2A190E");

    ctx.fillStyle = grad;
    ctx.shadowColor = "rgba(224, 122, 44, 0.42)";
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.06, radius * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#C9905B";
    ctx.lineWidth = Math.max(2.5, radius * 0.075);
    ctx.beginPath();
    ctx.ellipse(radius * 0.06, 0, radius * 0.9, radius * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#24160D";
    ctx.lineWidth = Math.max(2, radius * 0.055);
    ctx.beginPath();
    ctx.ellipse(radius * 0.1, 0, radius * 0.78, radius * 0.76, 0, 0, Math.PI * 2);
    ctx.stroke();

    const mouthX = radius * 0.2;
    const mouthR = radius * 0.66;
    ctx.fillStyle = "#0C0704";
    ctx.beginPath();
    ctx.arc(mouthX, 0, mouthR, 0, Math.PI * 2);
    ctx.fill();

    const teeth = 24;
    for (let t = 0; t < teeth; t++) {
      const a = (t / teeth) * Math.PI * 2;
      const ox = mouthX + Math.cos(a) * mouthR;
      const oy = Math.sin(a) * mouthR;
      const innerScale = t % 2 === 0 ? 0.28 : 0.4;
      const ix = mouthX + Math.cos(a) * (mouthR * innerScale);
      const iy = Math.sin(a) * (mouthR * innerScale);
      const px = -Math.sin(a) * (mouthR * 0.1);
      const py = Math.cos(a) * (mouthR * 0.1);

      ctx.fillStyle = t % 2 === 0 ? "#F5E6D3" : "#C9A16B";
      ctx.beginPath();
      ctx.moveTo(ox + px, oy + py);
      ctx.lineTo(ox - px, oy - py);
      ctx.lineTo(ix, iy);
      ctx.closePath();
      ctx.fill();
    }

    const throat = ctx.createRadialGradient(mouthX, 0, 1, mouthX, 0, mouthR * 0.46);
    throat.addColorStop(0, "rgba(255, 190, 82, 0.85)");
    throat.addColorStop(0.55, "rgba(204, 96, 28, 0.42)");
    throat.addColorStop(1, "rgba(12, 7, 4, 0)");
    ctx.fillStyle = throat;
    ctx.beginPath();
    ctx.arc(mouthX, 0, mouthR * 0.46, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const t = index / total;
    const bodyGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    bodyGrad.addColorStop(0, t < 0.55 ? "#D89E63" : "#C1854D");
    bodyGrad.addColorStop(0.32, "#9B683C");
    bodyGrad.addColorStop(0.68, "#5A381E");
    bodyGrad.addColorStop(1, "#21140C");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.62, radius, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#170E08";
    ctx.lineWidth = Math.max(2, radius * 0.1);
    ctx.beginPath();
    ctx.ellipse(-radius * 0.1, 0, radius * 0.56, radius * 0.96, 0, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();

    ctx.strokeStyle = "rgba(42, 24, 12, 0.45)";
    ctx.lineWidth = Math.max(1.2, radius * 0.05);
    ctx.beginPath();
    ctx.ellipse(radius * 0.08, 0, radius * 0.44, radius * 0.88, 0, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 224, 168, 0.34)";
    ctx.lineWidth = Math.max(1.5, radius * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.84, -Math.PI * 0.72, -Math.PI * 0.25);
    ctx.stroke();
  }

  ctx.restore();
};

const getInitialRevealed = () => {
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const all = {};
    MODULES.forEach((m) => { all[m.id] = true; });
    return all;
  }
  return {};
};

const HomeScreen = ({
  gridData,
  intensity,
  setIntensity,
  plan,
  setPlan,
  preset,
  setPreset,
  override,
  setOverride,
  arrakisId,
}) => {
  const [activeTab, setActiveTab] = useState(null);
  const [revealed, setRevealed] = useState(getInitialRevealed);
  const [touching, setTouching] = useState({});
  const [runId, setRunId] = useState(0);
  const [metrics, setMetrics] = useState(() => computeStageMetrics(1120));

  const stageRef = useRef(null);
  const backCanvasRef = useRef(null);
  const frontCanvasRef = useRef(null);
  const metricsRef = useRef(metrics);
  const angleRef = useRef(START_ANGLE);
  const revealedRef = useRef(revealed);
  const touchingRef = useRef({});
  const dissolveStartRef = useRef(null);
  const doneRef = useRef(false);

  // Unified tactical world shared across Global Map, Clans, Resources, Worm Alerts & Route Planner
  const world = useMemo(
    () => buildTacticalWorld({ gridData, intensity, preset }),
    [gridData, intensity, preset]
  );

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  const triggerReplay = useCallback(() => {
    revealedRef.current = {};
    touchingRef.current = {};
    dissolveStartRef.current = null;
    doneRef.current = false;
    angleRef.current = START_ANGLE;
    if (frontCanvasRef.current) {
      frontCanvasRef.current.style.filter = "none";
      frontCanvasRef.current.style.opacity = "1";
    }
    setRevealed({});
    setTouching({});
    setRunId((n) => n + 1);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const m = computeStageMetrics(rect.width);
        setMetrics(m);
        metricsRef.current = m;
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeTab]);

  useEffect(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [backCanvasRef.current, frontCanvasRef.current].forEach((canvas) => {
      if (!canvas) return;
      canvas.width = Math.round(metrics.width * dpr);
      canvas.height = Math.round(metrics.height * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }, [metrics]);

  useEffect(() => {
    if (activeTab !== null) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      angleRef.current = END_ANGLE;
      doneRef.current = true;
    }

    let rafId = null;
    let lastTime = performance.now();
    const SEGMENTS = 44;
    const SEG_SPACING = 2.15;

    const renderTrackAndWorm = (now, dissolveProgress) => {
      const backCanvas = backCanvasRef.current;
      const frontCanvas = frontCanvasRef.current;
      if (!backCanvas || !frontCanvas) return;

      const backCtx = backCanvas.getContext("2d");
      const frontCtx = frontCanvas.getContext("2d");
      const { width, height, cx, cy, rx, ry, wormHeadR } = metricsRef.current;

      backCtx.clearRect(0, 0, width, height);
      frontCtx.clearRect(0, 0, width, height);

      backCtx.save();
      backCtx.beginPath();
      for (let deg = 180; deg <= 360; deg += 2) {
        const pt = getArchPoint(deg, cx, cy, rx, ry);
        if (deg === 180) backCtx.moveTo(pt.x, pt.y);
        else backCtx.lineTo(pt.x, pt.y);
      }
      backCtx.strokeStyle = "rgba(224, 154, 62, 0.24)";
      backCtx.lineWidth = 4;
      backCtx.setLineDash([8, 10]);
      backCtx.stroke();
      backCtx.setLineDash([]);
      backCtx.restore();

      if (dissolveProgress >= 1 || prefersReduced) {
        frontCanvas.style.filter = "none";
        frontCanvas.style.opacity = "1";
        return;
      }

      if (dissolveProgress > 0) {
        const ease = dissolveProgress * dissolveProgress;
        frontCanvas.style.filter = `blur(${(ease * 10).toFixed(2)}px)`;
        frontCanvas.style.opacity = `${Math.max(0, 1 - ease * 0.95).toFixed(3)}`;
      } else {
        frontCanvas.style.filter = "none";
        frontCanvas.style.opacity = "1";
      }

      const headAngle = angleRef.current;
      const wavePhase = now * 0.004;

      for (let i = SEGMENTS - 1; i >= 0; i--) {
        const segAngle = headAngle - i * SEG_SPACING;
        if (segAngle < START_ANGLE - 4) continue;

        const pt = getArchPoint(segAngle, cx, cy, rx, ry);
        const pNext = getArchPoint(segAngle + 0.8, cx, cy, rx, ry);
        const pPrev = getArchPoint(segAngle - 0.8, cx, cy, rx, ry);
        const tangent = Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x);

        const sway = i === 0 ? 0 : Math.sin(wavePhase - i * 0.28) * 0.9;
        const wx = pt.x - Math.sin(tangent) * sway;
        const wy = pt.y + Math.cos(tangent) * sway;

        const taper = i === 0 ? 1 : Math.max(0.62, 1 - (i / SEGMENTS) * 0.38);
        const radius = wormHeadR * (i === 0 ? 1 : 0.92) * taper;

        const segDelay = (1 - i / SEGMENTS) * 0.42;
        const localDissolve =
          dissolveProgress <= 0
            ? 0
            : Math.min(1, Math.max(0, (dissolveProgress - segDelay) / (1 - segDelay)));
        const dissolveAlpha = Math.max(0, 1 - localDissolve * 1.15);
        const edgeFade = segAngle < 176 ? Math.max(0, (segAngle - (START_ANGLE - 4)) / 14) : 1;
        const segAlpha = Math.max(0, Math.min(1, edgeFade * dissolveAlpha * (1 - i * 0.007)));
        const drawR = radius * (1 + localDissolve * 0.14);

        drawColossalWormSegment(frontCtx, wx, wy, tangent, drawR, i, SEGMENTS, segAlpha);
      }
    };

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      let dissolveProgress = 0;

      if (dissolveStartRef.current == null) {
        const remaining = END_ANGLE - angleRef.current;
        const speedFactor = remaining < 14 ? Math.max(0.45, remaining / 14) : 1;
        angleRef.current = Math.min(END_ANGLE, angleRef.current + SPEED_DEG_PER_SEC * speedFactor * dt);
        const headAngle = angleRef.current;

        let touchChanged = false;
        const nextTouching = { ...touchingRef.current };
        let revealChanged = false;
        const nextRevealed = { ...revealedRef.current };

        MODULES.forEach((mod, idx) => {
          const tileAngle = TILE_ANGLES[idx];
          const delta = headAngle - tileAngle;
          const isNowTouching = Math.abs(delta) <= 14;
          if (!!nextTouching[mod.id] !== isNowTouching) {
            nextTouching[mod.id] = isNowTouching;
            touchChanged = true;
          }
          if (delta >= 9 && !nextRevealed[mod.id]) {
            nextRevealed[mod.id] = true;
            revealChanged = true;
          }
        });

        if (touchChanged) {
          touchingRef.current = nextTouching;
          setTouching(nextTouching);
        }
        if (revealChanged) {
          revealedRef.current = nextRevealed;
          setRevealed(nextRevealed);
        }

        if (angleRef.current >= END_ANGLE) {
          dissolveStartRef.current = now;
          if (Object.values(touchingRef.current).some(Boolean)) {
            touchingRef.current = {};
            setTouching({});
          }
        }
      } else {
        dissolveProgress = Math.min(1, (now - dissolveStartRef.current) / DISSOLVE_DURATION_MS);
        if (dissolveProgress >= 1) doneRef.current = true;
      }

      renderTrackAndWorm(now, dissolveProgress);
      if (!doneRef.current) rafId = requestAnimationFrame(step);
    };

    renderTrackAndWorm(performance.now(), doneRef.current ? 1 : 0);
    if (!doneRef.current) rafId = requestAnimationFrame(step);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [activeTab, runId, metrics]);

  const allRevealed = MODULES.every((m) => revealed[m.id]);
  const activeMod = MODULES.find((m) => m.id === activeTab);

  return (
    <div className="min-h-screen bg-[#120E0B] text-[#F5E6D3] flex flex-col relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-10 right-16 w-48 h-48 rounded-full opacity-25 blur-3xl z-0"
        style={{ background: "radial-gradient(circle, #F6C453 0%, #E07A2C 45%, transparent 72%)" }}
      />

      {/* Top Heading */}
      <header className="relative z-30 pt-9 pb-3 px-6 flex flex-col items-center text-center">
        <button onClick={() => setActiveTab(null)} className="cursor-pointer group focus:outline-none">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-[0.14em] uppercase drop-shadow-[0_6px_28px_rgba(224,122,44,0.28)]">
            ARRAKIS <span className="text-[#E07A2C] group-hover:text-[#F6C453] transition-colors">VANGUARD</span>
          </h1>
          <div className="w-40 h-1 bg-gradient-to-r from-transparent via-[#E07A2C] to-transparent mx-auto mt-3 rounded-full" />
        </button>
        <p className="text-[#B88252] text-[11px] sm:text-xs tracking-[0.26em] uppercase mt-2 font-mono">
          Desert Survival &amp; Resource Intelligence
        </p>
      </header>

      {!activeTab ? (
        <section className="relative flex-1 w-full flex flex-col items-center justify-start px-3 sm:px-6 pb-10">
          <div
            ref={stageRef}
            className="relative w-full max-w-[1180px] mx-auto select-none"
            style={{ height: `${metrics.height}px` }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 220"
              preserveAspectRatio="none"
              className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-36 z-0 opacity-70"
            >
              <defs>
                <linearGradient id="archDuneGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3B2516" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#120E0B" stopOpacity="0.98" />
                </linearGradient>
              </defs>
              <path d="M 0 120 Q 300 45 620 115 T 1200 95 L 1200 220 L 0 220 Z" fill="url(#archDuneGrad)" />
            </svg>

            <canvas ref={backCanvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-10" />

            <div
              className="pointer-events-none absolute inset-x-0 flex flex-col items-center text-center z-10 px-6"
              style={{ top: `${Math.round(metrics.cy - metrics.ry * 0.2)}px` }}
            >
              <span className="text-[10px] font-mono tracking-[0.3em] uppercase text-[#C58B58]/80">
                Sector {arrakisId}
              </span>
              <p className="text-xs sm:text-sm text-[#DCC7B0]/75 mt-1 max-w-sm">
                {allRevealed
                  ? "Hover any block for gold sand dust • Click to open"
                  : "Shai-Hulud is awakening each sector along the ridge..."}
              </p>
            </div>

            {MODULES.map((mod, idx) => {
              const pt = getArchPoint(TILE_ANGLES[idx], metrics.cx, metrics.cy, metrics.rx, metrics.ry);
              const isRevealed = !!revealed[mod.id];
              const isTouched = !!touching[mod.id];

              return (
                <div
                  key={mod.id}
                  className="absolute z-20"
                  style={{
                    left: `${pt.x - metrics.cardW / 2}px`,
                    top: `${pt.y - metrics.cardH / 2}px`,
                    width: `${metrics.cardW}px`,
                    height: `${metrics.cardH}px`,
                  }}
                >
                  <SandDustBlock className={`w-full h-full ${isTouched ? "worm-touch-tremor" : ""}`} dustIntensity={1.2} bleed={56}>
                    <button
                      type="button"
                      onClick={() => isRevealed && setActiveTab(mod.id)}
                      disabled={!isRevealed}
                      aria-label={isRevealed ? `Open ${mod.title}` : "Unrevealed sector block"}
                      className={`flip-card w-full h-full block text-left focus:outline-none ${isRevealed ? "cursor-pointer group" : "cursor-default"}`}
                    >
                      <div className={`flip-card-inner ${isRevealed ? "is-flipped" : ""}`}>
                        <div
                          className="flip-card-face border-2 transition-shadow duration-300"
                          style={{
                            background: "linear-gradient(155deg, #2B1D14 0%, #1C130E 55%, #140D09 100%)",
                            borderColor: isTouched ? "rgba(246, 196, 83, 0.9)" : "rgba(155, 104, 60, 0.36)",
                            boxShadow: isTouched
                              ? "0 0 28px rgba(246, 196, 83, 0.45), inset 0 0 18px rgba(224, 122, 44, 0.25)"
                              : "0 16px 32px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(245, 230, 211, 0.06)",
                          }}
                        />
                        <div
                          className="flip-card-face flip-card-back border-2 p-3 sm:p-4 flex flex-col justify-between transition-all duration-300 group-hover:scale-[1.04]"
                          style={{
                            background: "linear-gradient(140deg, #C98F59 0%, #966135 52%, #4D3018 100%)",
                            borderColor: "#D49B63",
                            boxShadow: "0 18px 36px rgba(0, 0, 0, 0.65), inset 0 1px 3px rgba(255, 255, 255, 0.22)",
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-mono tracking-widest uppercase bg-black/40 text-[#FFE7A3] px-2 py-0.5 rounded border border-[#FFE7A3]/25">
                              {mod.code}
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#FFE7A3] shadow-[0_0_8px_#FFE7A3]" />
                          </div>
                          <div>
                            <h3 className="text-xs sm:text-sm md:text-[15px] font-black text-[#FFF4E4] leading-tight drop-shadow">
                              {mod.title}
                            </h3>
                            <p className="text-[9px] sm:text-[10px] text-[#F5E6D3]/85 font-semibold uppercase tracking-wide mt-1 leading-snug">
                              {mod.sub}
                            </p>
                          </div>
                        </div>
                      </div>
                    </button>
                  </SandDustBlock>
                </div>
              );
            })}

            <canvas ref={frontCanvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-30" />
          </div>

          <div className="mt-2 z-20">
            <SandDustBlock dustIntensity={0.85} bleed={36}>
              <button
                type="button"
                onClick={triggerReplay}
                className="px-5 py-2 rounded-full bg-[#241812] border border-[#9B683C]/50 hover:border-[#F6C453] text-[#F5E6D3] text-[11px] font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer shadow-lg"
              >
                ↻ Replay Worm Reveal
              </button>
            </SandDustBlock>
          </div>
        </section>
      ) : (
        <main className="p-5 sm:p-8 z-20 max-w-6xl mx-auto w-full flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <SandDustBlock dustIntensity={0.7} bleed={30}>
              <button
                type="button"
                onClick={() => setActiveTab(null)}
                className="px-4 py-2 rounded-lg bg-[#241812] border border-[#9B683C]/40 hover:border-[#E07A2C] text-[#E07A2C] hover:text-[#F6C453] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                ← Return to Arch
              </button>
            </SandDustBlock>

            {/* Quick switch bar between all 5 core services */}
            <div className="flex flex-wrap gap-1.5">
              {MODULES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveTab(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all cursor-pointer ${
                    activeTab === m.id
                      ? "bg-[#E07A2C] border-[#FFE7A3] text-white shadow"
                      : "bg-[#241812] border-[#9B683C]/35 text-[#DCC7B0] hover:border-[#E07A2C]"
                  }`}
                >
                  {m.code} {m.title}
                </button>
              ))}
            </div>
          </div>

          {activeMod && (
            <div className="mb-4 flex items-center gap-3">
              <span className="px-2 py-0.5 rounded bg-[#E07A2C]/20 border border-[#E07A2C]/50 text-[#FFE7A3] text-[10px] font-mono font-bold">
                {activeMod.code}
              </span>
              <h2 className="text-lg font-black uppercase tracking-wider text-[#F5E6D3]">
                {activeMod.title}
              </h2>
              <span className="text-xs font-mono text-[#B88252] hidden sm:inline">
                — {activeMod.sub}
              </span>
            </div>
          )}

          {/* SERVICE 1: GLOBAL MAP (Everything Combined) */}
          {activeTab === "global" && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,510px)_1fr] gap-5 items-start">
              <TacticalCanvas
                world={world}
                mode="global"
                visibleRoutes={world.routes}
                title="100×100 · Global Combined Command Map"
              />
              <div className="space-y-3.5">
                <SandDustBlock dustIntensity={0.6} bleed={24}>
                  <div className="bg-[#241812] rounded-xl p-4 border border-[#9B683C]/45 shadow-lg">
                    <h3 className="text-xs font-black uppercase tracking-[0.16em] text-[#FFE7A3] mb-2">
                      Unified Sector Briefing
                    </h3>
                    <p className="text-xs text-[#DCC7B0] leading-relaxed mb-3">
                      Single global view combining our Sietch base at the center <b>(50, 50)</b>, all active{" "}
                      <b>Worm breach zones</b>, <b>Off-world Clan camps</b>, <b>Spice veins</b>, <b>Water basins</b>, and all classified{" "}
                      <b>Greedy / Medium / Low-Risk</b> A* routes.
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2.5 border-t border-[#9B683C]/25 text-[10px] font-mono">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-white border border-[#E07A2C]" /> HQ (50,50)</span>
                      <span className="flex items-center gap-1.5"><span className="text-[#F7CC4F]">◆</span> Spice ({world.spicePoints.length})</span>
                      <span className="flex items-center gap-1.5"><span className="text-[#EF4444]">▲</span> Worms ({world.worms.length})</span>
                      <span className="flex items-center gap-1.5"><span className="text-[#38BDF8]">💧</span> Water ({world.waterPoints.length})</span>
                      <span className="flex items-center gap-1.5"><span className="text-[#C084FC]">⬟</span> Clans ({world.clans.length})</span>
                    </div>
                  </div>
                </SandDustBlock>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Highest War Risk", val: `${Math.max(...world.clans.map((c) => c.warChancePct))}%`, sub: "House Harkonnen", color: "#F43F5E", tab: "clans" },
                    { label: "Active Worm Alerts", val: `${world.worms.filter((w) => w.severity === "CRITICAL").length} Critical`, sub: `${world.summary.dangerPct}% grid danger`, color: "#E57327", tab: "worms" },
                    { label: "People & Water", val: `${world.population.total.toLocaleString()}`, sub: "6.4 days water runway", color: "#38BDF8", tab: "resources" },
                    { label: "Routes Mapped", val: `${world.routes.length}`, sub: "Greedy / Medium / Low-Risk", color: "#34D399", tab: "routes" },
                  ].map((card) => (
                    <SandDustBlock key={card.label} dustIntensity={0.6} bleed={22}>
                      <button
                        type="button"
                        onClick={() => setActiveTab(card.tab)}
                        className="w-full text-left bg-[#241812] hover:bg-[#2C1D13] rounded-xl p-3.5 border border-[#9B683C]/40 hover:border-[#E07A2C] transition-all cursor-pointer"
                      >
                        <span className="block text-[9px] font-mono uppercase text-[#B88252]">{card.label}</span>
                        <span className="text-xl font-black font-mono" style={{ color: card.color }}>{card.val}</span>
                        <span className="block text-[10px] text-[#DCC7B0]/80 mt-0.5">{card.sub} →</span>
                      </button>
                    </SandDustBlock>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SERVICE 2: OFF-WORLD CLANS */}
          {activeTab === "clans" && <ClansPanel world={world} />}

          {/* SERVICE 3: RESOURCE MANAGEMENT */}
          {activeTab === "resources" && <ResourcesPanel world={world} />}

          {/* SERVICE 4: WORM ALERT ZONE */}
          {activeTab === "worms" && <WormAlertsPanel world={world} />}

          {/* SERVICE 5: ROUTE PLANNER */}
          {activeTab === "routes" && (
            <RoutePlannerPanel
              world={world}
              intensity={intensity}
              setIntensity={setIntensity}
              plan={plan}
              setPlan={setPlan}
              preset={preset}
              setPreset={setPreset}
              override={override}
              setOverride={setOverride}
            />
          )}
        </main>
      )}
    </div>
  );
};

export default HomeScreen;
