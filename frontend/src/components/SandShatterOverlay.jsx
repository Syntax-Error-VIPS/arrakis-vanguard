import React, { useEffect, useRef } from "react";

const SAND_COLORS = [
  "#E5CDA8",
  "#D8B48A",
  "#C89B6C",
  "#B68052",
  "#9E6A40",
  "#82522E",
  "#6C4326",
  "#4D2F19",
  "#342012",
];

const CARD_SAND_COLORS = [
  "#D4A574",
  "#C08A58",
  "#A67042",
  "#8C5932",
  "#6E4424",
  "#4F2F17",
  "#E4C9A1",
];

/**
 * Full-viewport sand-shatter-and-fall transition overlay.
 * Converts the home screen backdrop and module tiles into realistic falling
 * desert sand grains and sandstone shards, exposing the newly opened page beneath.
 */
const SandShatterOverlay = ({ snapshot, onComplete }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles = [];

    // 1) Shatter every home module card into dense crumbling sandstone grains & shards
    const cards = snapshot?.cards || [];
    cards.forEach((rect) => {
      const cols = Math.max(10, Math.round(rect.width / 11));
      const rows = Math.max(8, Math.round(rect.height / 11));
      const cellW = rect.width / cols;
      const cellH = rect.height / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = rect.left + (c + 0.5) * cellW + (Math.random() - 0.5) * 4;
          const y = rect.top + (r + 0.5) * cellH + (Math.random() - 0.5) * 4;
          const isShard = Math.random() < 0.22;
          const delay = (r / rows) * 0.14 + Math.random() * 0.2;
          const shadeIdx = Math.min(
            CARD_SAND_COLORS.length - 1,
            Math.floor(((r / rows) * 0.6 + (c / cols) * 0.4) * CARD_SAND_COLORS.length)
          );
          const color =
            Math.random() < 0.3
              ? CARD_SAND_COLORS[Math.floor(Math.random() * CARD_SAND_COLORS.length)]
              : CARD_SAND_COLORS[shadeIdx];

          particles.push({
            x,
            y,
            vx: (Math.random() - 0.38) * 140 + 48,
            vy: -35 + Math.random() * 90,
            w: isShard ? cellW * (0.6 + Math.random() * 0.6) : 2.2 + Math.random() * 3.8,
            h: isShard ? cellH * (0.5 + Math.random() * 0.55) : 1.8 + Math.random() * 3.2,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 9,
            delay,
            life: 1,
            decay: 0.92 + Math.random() * 0.45,
            gravity: isShard ? 880 + Math.random() * 360 : 620 + Math.random() * 340,
            color,
            isShard,
          });
        }
      }
    });

    // 2) Fine blowing desert sand sheet sweeping across the whole viewport
    const bgCount = Math.min(720, Math.round((vw * vh) / 2600));
    for (let i = 0; i < bgCount; i++) {
      const x = Math.random() * vw;
      const y = Math.random() * vh;
      const isDust = Math.random() < 0.38;
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.25) * 190 + 70,
        vy: -20 + Math.random() * 140,
        w: isDust ? 6 + Math.random() * 18 : 1.4 + Math.random() * 3.2,
        h: isDust ? 3 + Math.random() * 7 : 1.4 + Math.random() * 2.8,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 5,
        delay: (y / vh) * 0.26 + Math.random() * 0.24,
        life: 1,
        decay: isDust ? 1.15 + Math.random() * 0.45 : 0.95 + Math.random() * 0.45,
        gravity: isDust ? 240 + Math.random() * 160 : 580 + Math.random() * 360,
        color: SAND_COLORS[Math.floor(Math.random() * SAND_COLORS.length)],
        isShard: false,
        isDust,
      });
    }

    const DURATION = 1.25;
    let rafId = null;
    const startTime = performance.now();
    let lastTime = startTime;

    const frame = (now) => {
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, vw, vh);

      // Dissolving sand curtain sweeping from top to bottom, exposing the page beneath
      const curtainProgress = Math.min(1, elapsed / 0.78);
      if (curtainProgress < 1) {
        const edgeY = curtainProgress * (vh + 160) - 80;
        const grad = ctx.createLinearGradient(0, edgeY - 90, 0, edgeY + 120);
        grad.addColorStop(0, "rgba(18, 14, 11, 0)");
        grad.addColorStop(0.45, "rgba(62, 39, 22, 0.72)");
        grad.addColorStop(0.75, "rgba(26, 18, 12, 0.92)");
        grad.addColorStop(1, "rgba(18, 14, 11, 0.98)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, Math.max(0, edgeY - 90), vw, vh - Math.max(0, edgeY - 90));
      }

      // Draw falling sand grains & shattering card shards
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delay) {
          // Pre-shatter: hold card shards slightly so the tile visually breaks apart
          if (p.isShard) {
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
          }
          continue;
        }

        p.vy += p.gravity * dt;
        p.vx += 42 * dt; // Desert wind drift
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed * dt;
        p.life -= p.decay * dt;

        if (p.life <= 0 || p.y > vh + 40) continue;

        const alpha = p.isDust
          ? Math.max(0, p.life * 0.22)
          : Math.max(0, p.life * (p.isShard ? 0.92 : 0.88));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (elapsed < DURATION) {
        rafId = requestAnimationFrame(frame);
      } else {
        onComplete?.();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [snapshot, onComplete]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 w-screen h-screen"
    />
  );
};

export default SandShatterOverlay;
