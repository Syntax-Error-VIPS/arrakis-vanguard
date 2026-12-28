import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import TacticalCanvas from "./TacticalCanvas";
import ClansPanel from "./ClansPanel";
import ResourcesPanel from "./ResourcesPanel";
import WormAlertsPanel from "./WormAlertsPanel";
import RoutePlannerPanel from "./RoutePlannerPanel";
import SandDustBlock from "./SandDustBlock";
import { buildTacticalWorld } from "../utils/tacticalMapEngine";

const renderEngraving = (id) => {
  const stroke = "rgba(255, 231, 163, 0.22)";
  const shadow = "rgba(24, 13, 6, 0.45)";
  const common = {
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  switch (id) {
    case "global":
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <g {...common} stroke={shadow} strokeWidth="2.2" transform="translate(1,1)">
            <circle cx="60" cy="60" r="38" />
            <circle cx="60" cy="60" r="22" strokeDasharray="4 4" />
            <line x1="60" y1="12" x2="60" y2="108" />
            <line x1="12" y1="60" x2="108" y2="60" />
            <polygon points="60,28 67,53 92,60 67,67 60,92 53,67 28,60 53,53" />
          </g>
          <g {...common} stroke={stroke} strokeWidth="1.5">
            <circle cx="60" cy="60" r="38" />
            <circle cx="60" cy="60" r="22" strokeDasharray="4 4" />
            <line x1="60" y1="12" x2="60" y2="108" />
            <line x1="12" y1="60" x2="108" y2="60" />
            <polygon points="60,28 67,53 92,60 67,67 60,92 53,67 28,60 53,53" />
          </g>
        </svg>
      );
    case "clans":
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <g {...common} stroke={shadow} strokeWidth="2.2" transform="translate(1,1)">
            <polygon points="60,18 96,39 96,81 60,102 24,81 24,39" />
            <line x1="34" y1="86" x2="86" y2="34" />
            <line x1="86" y1="86" x2="34" y2="34" />
            <circle cx="60" cy="60" r="12" />
          </g>
          <g {...common} stroke={stroke} strokeWidth="1.5">
            <polygon points="60,18 96,39 96,81 60,102 24,81 24,39" />
            <line x1="34" y1="86" x2="86" y2="34" />
            <line x1="86" y1="86" x2="34" y2="34" />
            <circle cx="60" cy="60" r="12" />
          </g>
        </svg>
      );
    case "resources":
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <g {...common} stroke={shadow} strokeWidth="2.2" transform="translate(1,1)">
            <path d="M60 20 C78 44 88 58 88 73 A28 28 0 0 1 32 73 C32 58 42 44 60 20 Z" />
            <path d="M44 76 Q60 68 76 76" />
            <polygon points="60,42 68,54 60,66 52,54" />
          </g>
          <g {...common} stroke={stroke} strokeWidth="1.5">
            <path d="M60 20 C78 44 88 58 88 73 A28 28 0 0 1 32 73 C32 58 42 44 60 20 Z" />
            <path d="M44 76 Q60 68 76 76" />
            <polygon points="60,42 68,54 60,66 52,54" />
          </g>
        </svg>
      );
    case "worms":
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <g {...common} stroke={shadow} strokeWidth="2.2" transform="translate(1,1)">
            <circle cx="60" cy="60" r="40" />
            <circle cx="60" cy="60" r="28" />
            <circle cx="60" cy="60" r="15" />
            <path d="M16 92 Q38 82 60 92 T104 92" />
          </g>
          <g {...common} stroke={stroke} strokeWidth="1.5">
            <circle cx="60" cy="60" r="40" />
            <circle cx="60" cy="60" r="28" />
            <circle cx="60" cy="60" r="15" />
            <path d="M16 92 Q38 82 60 92 T104 92" />
          </g>
        </svg>
      );
    case "routes":
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <g {...common} stroke={shadow} strokeWidth="2.2" transform="translate(1,1)">
            <circle cx="28" cy="88" r="6" />
            <circle cx="92" cy="30" r="6" />
            <path d="M33 83 L87 35" strokeDasharray="5 4" />
            <path d="M34 86 Q56 40 86 32" />
            <path d="M32 90 Q74 86 90 36" strokeDasharray="3 4" />
          </g>
          <g {...common} stroke={stroke} strokeWidth="1.5">
            <circle cx="28" cy="88" r="6" />
            <circle cx="92" cy="30" r="6" />
            <path d="M33 83 L87 35" strokeDasharray="5 4" />
            <path d="M34 86 Q56 40 86 32" />
            <path d="M32 90 Q74 86 90 36" strokeDasharray="3 4" />
          </g>
        </svg>
      );
  }
};

const MODULES = [
  { id: "global", code: "M01", title: "Global Map", sub: "All Sectors, Pointers & Routes" },
  { id: "clans", code: "M02", title: "Off-World Clans", sub: "Camps, Tech & War Risk" },
  { id: "resources", code: "M03", title: "Resource Mgmt", sub: "People, Water & Bulletins" },
  { id: "worms", code: "M04", title: "Worm Alert Zone", sub: "Breach Radar & Predictions" },
  { id: "routes", code: "M05", title: "Route Planner", sub: "Greedy, Medium & Low-Risk" },
];

// Evenly spaced along the top semi-circle (180° left → 270° top → 360° right)
const TILE_ANGLES = [186, 228, 270, 312, 354];

// Single pass across the top semi-circle, then descend smoothly off-screen
const START_ANGLE = 166;
const END_ANGLE = 490;
const SPEED_DEG_PER_SEC = 31;

const getArchPoint = (angleDeg, cx, cy, rx, ry) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * rx,
    y: cy + Math.sin(rad) * ry,
  };
};

const getMobileCCurvePoint = (p, m) => {
  // Smooth symmetric C-curve: M01 (p=0) top-right → M03 (p=0.5) mid-left → M05 (p=1) bottom-right
  const t = p * 2 - 1; // -1 at top, 0 at middle, +1 at bottom
  const xFactor = Math.pow(Math.min(1.15, Math.abs(t)), 1.65);
  const clampedY = Math.max(-1.08, Math.min(1.08, t));
  return {
    x: m.leftCenterX + (m.rightCenterX - m.leftCenterX) * Math.min(1.08, xFactor),
    y: m.cy + clampedY * m.ry,
  };
};

const computeStageMetrics = (w, isMobile = false) => {
  if (isMobile) {
    // Full-screen mobile C-curve layout: spans full width & height with zero overlap
    const width = Math.max(300, w);
    const sidePad = 6;
    const cardW = Math.round(Math.min(196, Math.max(146, width * 0.49)));
    const vh = typeof window !== "undefined" ? window.innerHeight : 780;
    const targetStageH = Math.max(500, Math.min(620, vh - 210));
    const cardH = Math.round(Math.max(76, Math.min(90, targetStageH / 6.3)));

    const leftCenterX = sidePad + cardW / 2;
    const rightCenterX = width - sidePad - cardW / 2;
    const wormHeadR = Math.max(26, Math.min(36, cardH * 0.4));
    const topPad = Math.max(cardH / 2 + 16, wormHeadR + 14);
    const bottomPad = Math.max(cardH / 2 + 18, wormHeadR + 16);
    const ry = Math.max(165, (targetStageH - topPad - bottomPad) / 2);
    const cy = topPad + ry;
    const height = Math.ceil(cy + ry + bottomPad);

    const baseMetrics = {
      width,
      height,
      cardW,
      cardH,
      wormHeadR,
      cx: width / 2,
      cy,
      rx: Math.max(40, (rightCenterX - leftCenterX) / 2),
      ry,
      leftCenterX,
      rightCenterX,
      mobile: true,
    };

    const tilePos = MODULES.map((_, i) =>
      getMobileCCurvePoint(i / (MODULES.length - 1), baseMetrics)
    );

    return { ...baseMetrics, tilePos };
  }
  const width = Math.max(360, w);
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const cardW = Math.round(Math.min(232, Math.max(152, width * 0.14)));
  const cardH = cardW; // Square blocks
  const wormHeadR = Math.max(42, Math.min(72, cardW * 0.31));
  const sidePad = Math.max(12, Math.min(24, width * 0.014));
  const rx = Math.max(220, (width - cardW - sidePad * 2) / 2);
  const topPad = Math.max(cardH / 2 + 8, wormHeadR + 8);
  const bottomPad = Math.max(cardH / 2 + 10, wormHeadR + 10);
  const availH = Math.max(580, vh - 12);
  const ry = Math.max(250, Math.round(availH - topPad - bottomPad));
  const cx = width / 2;
  const cy = topPad + ry;
  const height = Math.ceil(cy + bottomPad);
  return { width, height, cardW, cardH, wormHeadR, cx, cy, rx, ry };
};

const drawColossalWormSegment = (ctx, x, y, tangent, radius, index, total, alpha) => {
  if (alpha <= 0.005) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tangent);
  ctx.globalAlpha = alpha;

  if (index === 0) {
    // Realistic Dune Shai-Hulud 3-lobed flared hood & cavernous maw
    ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
    ctx.shadowBlur = 18;

    // Outer 3-lobed sandy-taupe armor hood
    const hoodGrad = ctx.createRadialGradient(
      -radius * 0.22,
      -radius * 0.24,
      radius * 0.12,
      0,
      0,
      radius * 1.24
    );
    hoodGrad.addColorStop(0, "#DEC9AA");
    hoodGrad.addColorStop(0.45, "#B0926E");
    hoodGrad.addColorStop(0.8, "#6E5238");
    hoodGrad.addColorStop(1, "#332316");

    ctx.fillStyle = hoodGrad;
    ctx.beginPath();
    const lobes = 3;
    const steps = 48;
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const lobeMod = 1 + 0.13 * Math.cos(a * lobes);
      const px = Math.cos(a) * radius * 1.08 * lobeMod;
      const py = Math.sin(a) * radius * 1.06 * lobeMod;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Outer hood ridge highlight & dark fold crease
    ctx.strokeStyle = "rgba(236, 218, 190, 0.45)";
    ctx.lineWidth = Math.max(1.8, radius * 0.05);
    ctx.stroke();

    const mouthX = radius * 0.14;
    const mouthR = radius * 0.74;

    // Fleshy dark-brown inner mouth rim
    const rimGrad = ctx.createRadialGradient(mouthX, 0, mouthR * 0.35, mouthX, 0, mouthR);
    rimGrad.addColorStop(0, "#070403");
    rimGrad.addColorStop(0.55, "#2C160C");
    rimGrad.addColorStop(0.85, "#5A331D");
    rimGrad.addColorStop(1, "#3E2313");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(mouthX, 0, mouthR, 0, Math.PI * 2);
    ctx.fill();

    // Multi-row jagged ivory/bone teeth curving inward
    const outerTeeth = 30;
    for (let t = 0; t < outerTeeth; t++) {
      const a = (t / outerTeeth) * Math.PI * 2;
      const ox = mouthX + Math.cos(a) * (mouthR * 0.96);
      const oy = Math.sin(a) * (mouthR * 0.96);
      const innerScale = t % 2 === 0 ? 0.44 : 0.56;
      const ix = mouthX + Math.cos(a + 0.04) * (mouthR * innerScale);
      const iy = Math.sin(a + 0.04) * (mouthR * innerScale);
      const px = -Math.sin(a) * (mouthR * 0.085);
      const py = Math.cos(a) * (mouthR * 0.085);

      ctx.fillStyle = t % 2 === 0 ? "#E8DAC3" : "#BDA584";
      ctx.beginPath();
      ctx.moveTo(ox + px, oy + py);
      ctx.lineTo(ox - px, oy - py);
      ctx.lineTo(ix, iy);
      ctx.closePath();
      ctx.fill();
    }

    // Deep pitch-black gullet core (no neon glow)
    const gullet = ctx.createRadialGradient(mouthX, 0, 1, mouthX, 0, mouthR * 0.46);
    gullet.addColorStop(0, "#040202");
    gullet.addColorStop(0.7, "#110805");
    gullet.addColorStop(1, "rgba(24, 12, 7, 0)");
    ctx.fillStyle = gullet;
    ctx.beginPath();
    ctx.arc(mouthX, 0, mouthR * 0.46, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Matte sandy-taupe segmented armor plates with deep overlapping folds
    const t = index / total;
    const bodyGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    bodyGrad.addColorStop(0, t < 0.55 ? "#D4BE9C" : "#C2AA86");
    bodyGrad.addColorStop(0.28, "#A98C68");
    bodyGrad.addColorStop(0.68, "#6E5238");
    bodyGrad.addColorStop(1, "#2A1C12");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.64, radius, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep dark shadow crease between armor rings
    ctx.strokeStyle = "#1E130B";
    ctx.lineWidth = Math.max(2.4, radius * 0.11);
    ctx.beginPath();
    ctx.ellipse(-radius * 0.12, 0, radius * 0.58, radius * 0.96, 0, -Math.PI * 0.58, Math.PI * 0.58);
    ctx.stroke();

    // Secondary weathered skin fold
    ctx.strokeStyle = "rgba(48, 30, 16, 0.52)";
    ctx.lineWidth = Math.max(1.2, radius * 0.05);
    ctx.beginPath();
    ctx.ellipse(radius * 0.1, 0, radius * 0.44, radius * 0.88, 0, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();

    // Subtle dusty top-ridge highlight
    ctx.strokeStyle = "rgba(240, 224, 198, 0.32)";
    ctx.lineWidth = Math.max(1.4, radius * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.85, -Math.PI * 0.72, -Math.PI * 0.25);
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
  userClan,
  onNotify,
  onSandTransition,
}) => {
  const [activeTab, setActiveTab] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [revealed, setRevealed] = useState(getInitialRevealed);
  const [touching, setTouching] = useState({});
  const [runId, setRunId] = useState(0);
  const mainPanelRef = useRef(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
  );
  const [metrics, setMetrics] = useState(() =>
    computeStageMetrics(isMobile ? 390 : 1120, isMobile)
  );

  const stageRef = useRef(null);
  const tileRefs = useRef({});
  const backCanvasRef = useRef(null);
  const frontCanvasRef = useRef(null);
  const metricsRef = useRef(metrics);
  const angleRef = useRef(START_ANGLE);
  const revealedRef = useRef(revealed);
  const touchingRef = useRef({});
  const dissolveStartRef = useRef(null);
  const doneRef = useRef(false);
  const isMobileRef = useRef(isMobile);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = (matches) => {
      isMobileRef.current = matches;
      setIsMobile(matches);
      const el = stageRef.current;
      if (el && el.getBoundingClientRect().width > 0) {
        setMetrics(computeStageMetrics(el.getBoundingClientRect().width, matches));
      }
    };
    apply(mq.matches);
    mq.addEventListener("change", (e) => apply(e.matches));
    return () => mq.removeEventListener("change", (e) => apply(e.matches));
  }, []);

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
        const m = computeStageMetrics(rect.width, isMobileRef.current);
        setMetrics(m);
        metricsRef.current = m;
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [activeTab, isMobile]);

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
    const MOBILE = !!metrics.mobile;

    // Map a sweep value f ∈ [START_ANGLE, END_ANGLE] to a point on the active
    // track: the top semi-circle arch on desktop (descending past 360°), or
    // the full-width C-curve on mobile (descending past the bottom card).
    const trackPoint = (f) => {
      const m = metricsRef.current;
      if (m.mobile) {
        const p = (f - TILE_ANGLES[0]) / (TILE_ANGLES[TILE_ANGLES.length - 1] - TILE_ANGLES[0]);
        if (p <= 1) {
          return getMobileCCurvePoint(p, m);
        }
        const endPt = getMobileCCurvePoint(1, m);
        return {
          x: endPt.x,
          y: endPt.y + (p - 1) * (m.ry * 2.15),
        };
      }
      if (f <= 360) {
        return getArchPoint(f, m.cx, m.cy, m.rx, m.ry);
      }
      // Continue straight down off the bottom of the scenery
      const extraRad = ((f - 360) * Math.PI) / 180;
      return {
        x: m.cx + m.rx,
        y: m.cy + extraRad * m.ry,
      };
    };

    const renderTrackAndWorm = (now) => {
      const backCanvas = backCanvasRef.current;
      const frontCanvas = frontCanvasRef.current;
      if (!backCanvas || !frontCanvas) return;

      const backCtx = backCanvas.getContext("2d");
      const frontCtx = frontCanvas.getContext("2d");
      const { width, height, cx, cy, rx, ry, wormHeadR } = metricsRef.current;

      backCtx.clearRect(0, 0, width, height);
      frontCtx.clearRect(0, 0, width, height);

      backCtx.save();
      backCtx.strokeStyle = "rgba(224, 154, 62, 0.24)";
      backCtx.lineWidth = 4;
      backCtx.setLineDash([8, 10]);
      backCtx.beginPath();
      // Render track based on mode
      if (metricsRef.current.mobile) {
        for (let f = START_ANGLE; f <= TILE_ANGLES[TILE_ANGLES.length - 1]; f += 2) {
          const pt = trackPoint(f);
          if (f === START_ANGLE) backCtx.moveTo(pt.x, pt.y);
          else backCtx.lineTo(pt.x, pt.y);
        }
      } else {
        for (let deg = 180; deg <= 360; deg += 2) {
          const pt = getArchPoint(deg, cx, cy, rx, ry);
          if (deg === 180) backCtx.moveTo(pt.x, pt.y);
          else backCtx.lineTo(pt.x, pt.y);
        }
      }
      backCtx.stroke();
      backCtx.setLineDash([]);
      backCtx.restore();

      if (doneRef.current || prefersReduced) {
        return;
      }

      const headAngle = angleRef.current;
      const wavePhase = now * 0.004;
      let anyVisible = false;

      for (let i = SEGMENTS - 1; i >= 0; i--) {
        const segAngle = headAngle - i * SEG_SPACING;
        if (segAngle < START_ANGLE - 4) continue;

        const pt = trackPoint(segAngle);
        if (pt.y - wormHeadR * 1.3 > height) continue;

        anyVisible = true;
        const pNext = trackPoint(segAngle + 0.8);
        const pPrev = trackPoint(segAngle - 0.8);
        const tangent = Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x);

        const sway = i === 0 ? 0 : Math.sin(wavePhase - i * 0.28) * 0.9;
        const wx = pt.x - Math.sin(tangent) * sway;
        const wy = pt.y + Math.cos(tangent) * sway;

        const taper = i === 0 ? 1 : Math.max(0.62, 1 - (i / SEGMENTS) * 0.38);
        const radius = wormHeadR * (i === 0 ? 1 : 0.92) * taper;

        const edgeFade = MOBILE
          ? 1
          : segAngle < 176
          ? Math.max(0, (segAngle - (START_ANGLE - 4)) / 14)
          : 1;
        const segAlpha = Math.max(0, Math.min(1, edgeFade * (1 - i * 0.007)));

        drawColossalWormSegment(frontCtx, wx, wy, tangent, radius, i, SEGMENTS, segAlpha);
      }

      if (headAngle > 365 && !anyVisible) {
        doneRef.current = true;
      }
    };

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      angleRef.current = Math.min(END_ANGLE, angleRef.current + SPEED_DEG_PER_SEC * dt);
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

      if (headAngle >= END_ANGLE) {
        doneRef.current = true;
      }

      renderTrackAndWorm(now);
      if (!doneRef.current) rafId = requestAnimationFrame(step);
    };

    renderTrackAndWorm(performance.now());
    if (!doneRef.current) rafId = requestAnimationFrame(step);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [activeTab, runId, metrics]);

  const allRevealed = MODULES.every((m) => revealed[m.id]);
  const activeMod = MODULES.find((m) => m.id === activeTab);

  // Trigger sand-shatter transition when opening a module from the home arch
  const handleOpenModule = useCallback((modId) => {
    const els = MODULES.map((m) => tileRefs.current[m.id]).filter(Boolean);
    onSandTransition?.(els);
    setActiveTab(modId);
  }, [onSandTransition]);

  const handleSwitchTab = useCallback((nextTab) => {
    if (nextTab === activeTab) return;
    if (nextTab === null) {
      onSandTransition?.(mainPanelRef.current ? [mainPanelRef.current] : []);
    } else if (activeTab === null) {
      const els = MODULES.map((m) => tileRefs.current[m.id]).filter(Boolean);
      onSandTransition?.(els);
    } else {
      onSandTransition?.(mainPanelRef.current ? [mainPanelRef.current] : []);
    }
    setActiveTab(nextTab);
    setMobileMenuOpen(false);
  }, [activeTab, onSandTransition]);

  // Desktop home places the title cleanly in the middle of the page inside the arc;
  // opening a page slides it smoothly upward to the default top header position.
  const titleInsideArch = !activeTab && !metrics.mobile;
  const titleOffsetY = titleInsideArch
    ? Math.max(220, Math.round(metrics.cy - metrics.ry * 0.56))
    : 0;

  return (
    <div
      className={`bg-[#120E0B] text-[#F5E6D3] flex flex-col relative overflow-x-hidden ${
        titleInsideArch ? "h-screen overflow-y-hidden" : "min-h-screen"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-10 right-16 w-48 h-48 rounded-full opacity-25 blur-3xl z-0"
        style={{ background: "radial-gradient(circle, #F6C453 0%, #E07A2C 45%, transparent 72%)" }}
      />

      {/* Shared Heading: rests inside the arc on desktop home, slides up when opening a page */}
      <header
        className={`relative z-30 pt-14 sm:pt-7 pb-2 px-4 sm:px-6 flex flex-col items-center text-center transition-transform duration-[920ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          titleInsideArch ? "pointer-events-none" : ""
        }`}
        style={{
          transform: `translate3d(0, ${titleOffsetY}px, 0)`,
          willChange: "transform",
        }}
      >
        <button
          onClick={() => handleSwitchTab(null)}
          className={`cursor-pointer group focus:outline-none ${titleInsideArch ? "pointer-events-auto" : ""}`}
        >
          <h1
            className={`font-bold tracking-[0.16em] uppercase leading-[0.95] drop-shadow-[0_6px_28px_rgba(224,122,44,0.28)] transition-all duration-[920ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              titleInsideArch
                ? "text-3xl sm:text-5xl md:text-6xl lg:text-[4.25rem]"
                : "text-3xl sm:text-5xl md:text-[3.4rem]"
            }`}
            style={{ fontFamily: "'Oswald', system-ui, sans-serif" }}
          >
            ARRAKIS <span className="text-[#E07A2C] group-hover:text-[#F6C453] transition-colors">VANGUARD</span>
          </h1>
          <div className="w-32 sm:w-44 h-1 bg-gradient-to-r from-transparent via-[#E07A2C] to-transparent mx-auto mt-2 sm:mt-3 rounded-full" />
        </button>
        <p className="text-[#B88252] text-[10px] sm:text-xs tracking-[0.22em] sm:tracking-[0.28em] uppercase mt-2 font-mono">
          Desert Survival &amp; Resource Intelligence
        </p>
      </header>

      {!activeTab ? (
        <section
          className={`relative flex-1 w-full flex flex-col items-center justify-end px-3 sm:px-8 pb-2 sm:pb-3 ${
            titleInsideArch ? "sm:-mt-[116px]" : ""
          }`}
        >
          <div
            ref={stageRef}
            className="relative w-full mx-auto select-none"
            style={{ height: `${metrics.height}px` }}
          >
            {!metrics.mobile && (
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
            )}

            <canvas ref={backCanvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-10" />

            {MODULES.map((mod, idx) => {
              const pos = metrics.mobile
                ? metrics.tilePos[idx]
                : getArchPoint(TILE_ANGLES[idx], metrics.cx, metrics.cy, metrics.rx, metrics.ry);
              const isRevealed = !!revealed[mod.id];
              const isTouched = !!touching[mod.id];

              return (
                <div
                  key={mod.id}
                  ref={(el) => {
                    tileRefs.current[mod.id] = el;
                  }}
                  className="absolute z-20"
                  style={{
                    left: `${pos.x - metrics.cardW / 2}px`,
                    top: `${pos.y - metrics.cardH / 2}px`,
                    width: `${metrics.cardW}px`,
                    height: `${metrics.cardH}px`,
                  }}
                >
                  <SandDustBlock className={`w-full h-full ${isTouched ? "worm-touch-tremor" : ""}`} dustIntensity={1.2} bleed={56}>
                    <button
                      type="button"
                      onClick={() => isRevealed && handleOpenModule(mod.id)}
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
                          className="flip-card-face flip-card-back border-2 p-2.5 sm:p-4 flex flex-col justify-between overflow-hidden transition-all duration-300 group-hover:scale-[1.04]"
                          style={{
                            background: "linear-gradient(140deg, #C98F59 0%, #966135 52%, #4D3018 100%)",
                            borderColor: "#D49B63",
                            boxShadow: "0 18px 36px rgba(0, 0, 0, 0.65), inset 0 1px 3px rgba(255, 255, 255, 0.22)",
                          }}
                        >
                          {/* Relative lined engraved drawing (shifted slightly upper for clean gap) */}
                          <div className="pointer-events-none absolute inset-x-0 top-5 bottom-14 sm:top-7 sm:bottom-20 flex items-center justify-center px-6 sm:px-9 opacity-80">
                            {renderEngraving(mod.id)}
                          </div>
                          <div className="relative z-10 flex items-center justify-between">
                            <span className="text-[9px] font-mono tracking-widest uppercase bg-black/40 text-[#FFE7A3] px-2 py-0.5 rounded border border-[#FFE7A3]/25">
                              {mod.code}
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#FFE7A3] shadow-[0_0_8px_#FFE7A3]" />
                          </div>
                          <div className="relative z-10 text-center">
                            <h3
                              className="text-[13px] sm:text-base md:text-lg font-black leading-tight truncate sm:whitespace-normal sm:overflow-visible"
                              style={{
                                color: "#2A170B",
                                textShadow: "0 1px 0 rgba(255, 226, 175, 0.38), 0 -1px 1px rgba(12, 6, 2, 0.55)",
                              }}
                            >
                              {mod.title}
                            </h3>
                            <p
                              className="text-[9px] sm:text-[10px] md:text-[11px] font-bold uppercase tracking-wide mt-0.5 sm:mt-1 leading-snug line-clamp-2"
                              style={{
                                color: "#3A2110",
                                textShadow: "0 1px 0 rgba(255, 226, 175, 0.28)",
                              }}
                            >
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

          <div className="mt-1 mb-1 z-20 sm:absolute sm:bottom-16 sm:left-1/2 sm:-translate-x-1/2">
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
        <main ref={mainPanelRef} className="p-5 sm:p-8 z-20 max-w-[1600px] mx-auto w-full flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <SandDustBlock dustIntensity={0.7} bleed={30}>
              <button
                type="button"
                onClick={() => handleSwitchTab(null)}
                className="px-4 py-2 rounded-lg bg-[#241812] border border-[#9B683C]/40 hover:border-[#E07A2C] text-[#E07A2C] hover:text-[#F6C453] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                ← Return to Arch
              </button>
            </SandDustBlock>

            {/* Quick switch bar: collapsible menu on mobile, inline on sm+ */}
            <div className="sm:hidden relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                className="px-3 py-2 rounded-lg bg-[#241812] border border-[#9B683C]/45 text-[#FFE7A3] text-[10px] font-mono font-bold uppercase cursor-pointer"
              >
                {mobileMenuOpen ? "✕ Close Menu" : `☰ ${activeMod ? activeMod.code : "Modules"}`}
              </button>
              {mobileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 z-40 bg-[#1C130E] border border-[#9B683C]/55 rounded-xl p-2 shadow-2xl space-y-1">
                  {MODULES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSwitchTab(m.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all cursor-pointer ${
                        activeTab === m.id
                          ? "bg-[#E07A2C] border-[#FFE7A3] text-white"
                          : "bg-[#241812] border-[#9B683C]/25 text-[#DCC7B0]"
                      }`}
                    >
                      {m.code} {m.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden sm:flex flex-wrap gap-1.5">
              {MODULES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSwitchTab(m.id)}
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
                  <div className="sandstone-tile rounded-xl p-4 border-2">
                    <h3 className="text-xs font-black uppercase tracking-[0.16em] engraved-text mb-2">
                      Unified Sector Briefing
                    </h3>
                    <p className="text-xs engraved-sub font-semibold leading-relaxed mb-3">
                      Single global view combining our Sietch base at the center <b>(50, 50)</b>, all active{" "}
                      <b>Worm breach zones</b>, <b>Off-world Clan camps</b>, <b>Spice veins</b>, <b>Water basins</b>, and all classified{" "}
                      <b>Greedy / Medium / Low-Risk</b> A* routes.
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2.5 border-t border-[#3A2110]/30 text-[10px] font-mono font-bold engraved-sub">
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
                        onClick={() => handleSwitchTab(card.tab)}
                        className="w-full text-left sandstone-tile hover:brightness-105 rounded-xl p-3.5 border-2 transition-all cursor-pointer"
                      >
                        <span className="block text-[9px] font-mono font-bold uppercase engraved-sub">{card.label}</span>
                        <span className="text-xl font-black font-mono tabular-nums engraved-text">{card.val}</span>
                        <span className="block text-[10px] font-bold engraved-sub mt-0.5 tabular-nums">{card.sub} →</span>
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
          {activeTab === "resources" && <ResourcesPanel world={world} onNotify={onNotify} />}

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
              onNotify={onNotify}
            />
          )}
        </main>
      )}

      {!titleInsideArch && (
        <footer className="relative z-20 px-6 py-4 text-center text-[10px] font-mono uppercase tracking-[0.2em] text-[#B88252]/70 border-t border-[#9B683C]/15">
          © {new Date().getFullYear()} Arrakis Vanguard · Sector {arrakisId}{userClan ? ` · ${userClan}` : ""}
        </footer>
      )}
    </div>
  );
};

export default HomeScreen;
