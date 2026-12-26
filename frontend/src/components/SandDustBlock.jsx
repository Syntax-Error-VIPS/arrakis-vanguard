import React, { useEffect, useRef, useCallback } from "react";

const GOLD_PALETTE = [
  "#FFE7A3",
  "#F6C453",
  "#E8A938",
  "#E07A2C",
  "#C58B58",
];

/**
 * Wraps any block/card so hovering sheds shimmering gold sand dust,
 * and incrementing `burstKey` triggers an immediate golden dust burst.
 */
const SandDustBlock = ({
  children,
  className = "",
  innerClassName = "",
  style,
  burstKey = 0,
  dustIntensity = 1,
  bleed = 52,
  disabled = false,
  ...rest
}) => {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const hoveredRef = useRef(false);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });
  const particlesRef = useRef([]);
  const rafRef = useRef(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const lastTimeRef = useRef(0);

  const spawnParticle = (originX, originY, options = {}) => {
    const w = sizeRef.current.w || 200;
    const h = sizeRef.current.h || 140;
    const color = GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)];
    const x =
      originX !== undefined
        ? originX
        : Math.random() * w;
    const y =
      originY !== undefined
        ? originY
        : h * (0.35 + Math.random() * 0.65);

    particlesRef.current.push({
      x,
      y,
      vx: (Math.random() - 0.5) * (options.spreadX ?? 36) + (options.wind ?? 14),
      vy: options.vy ?? (18 + Math.random() * 54),
      size: options.size ?? (1.1 + Math.random() * 2.8),
      life: 1,
      decay: options.decay ?? (0.55 + Math.random() * 0.65),
      color,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: 6 + Math.random() * 8,
    });
  };

  const ensureRunning = useCallback(() => {
    if (rafRef.current != null) return;
    lastTimeRef.current = performance.now();

    const step = (now) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }

      const ctx = canvas.getContext("2d");
      const { w, h } = sizeRef.current;
      const cw = w + bleed * 2;
      const ch = h + bleed * 2;

      ctx.clearRect(0, 0, cw, ch);

      // Continuously shed sand while hovered
      if (hoveredRef.current && !disabled && w > 0 && h > 0) {
        const spawnCount = Math.random() < 0.7 ? Math.max(1, Math.round(2 * dustIntensity)) : 1;
        for (let i = 0; i < spawnCount; i++) {
          const r = Math.random();
          if (r < 0.55) {
            // Shed along bottom lip of the block
            spawnParticle(Math.random() * w, h - 2 + Math.random() * 4, {
              vy: 26 + Math.random() * 52,
              spreadX: 28,
            });
          } else if (r < 0.8 && pointerRef.current.active) {
            // Shed gently around cursor position
            spawnParticle(
              pointerRef.current.x * w + (Math.random() - 0.5) * 34,
              pointerRef.current.y * h + (Math.random() - 0.5) * 18,
              { vy: 18 + Math.random() * 42, spreadX: 38 }
            );
          } else {
            // Shed from left / right edges
            const edgeX = Math.random() < 0.5 ? Math.random() * 6 : w - Math.random() * 6;
            spawnParticle(edgeX, Math.random() * h * 0.9, {
              vy: 22 + Math.random() * 46,
              spreadX: 32,
            });
          }
        }
      }

      // Cap particles for smooth 60fps
      if (particlesRef.current.length > 140) {
        particlesRef.current.splice(0, particlesRef.current.length - 140);
      }

      // Update & draw particles
      const alive = [];
      for (let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        p.vy += 68 * dt; // Gravity
        p.vx *= 1 - 0.45 * dt; // Air drag
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt;
        p.twinkle += p.twinkleSpeed * dt;

        if (p.life <= 0) continue;
        alive.push(p);

        const shimmer = 0.72 + 0.28 * Math.sin(p.twinkle);
        const alpha = Math.max(0, p.life * shimmer);
        const drawX = p.x + bleed;
        const drawY = p.y + bleed;
        const radius = Math.max(0.5, p.size * (0.45 + 0.55 * p.life));

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      particlesRef.current = alive;

      if (hoveredRef.current || alive.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [bleed, disabled, dustIntensity]);

  // Resize canvas to match wrapper + bleed
  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const updateSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      sizeRef.current = { w, h };

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = w + bleed * 2;
      const ch = h + bleed * 2;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(wrapper);

    return () => {
      ro.disconnect();
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [bleed]);

  // Burst of gold dust when burstKey increments (e.g. worm flips card)
  useEffect(() => {
    if (!burstKey) return;
    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    for (let i = 0; i < 32; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      spawnParticle(px, py, {
        vy: -25 + Math.random() * 75,
        spreadX: 95,
        wind: 18,
        size: 1.4 + Math.random() * 3.1,
        decay: 0.48 + Math.random() * 0.45,
      });
    }
    ensureRunning();
  }, [burstKey, ensureRunning]);

  const handleMouseEnter = () => {
    if (disabled) return;
    hoveredRef.current = true;
    const { w, h } = sizeRef.current;
    // Initial light shimmer puff when cursor enters
    for (let i = 0; i < 8; i++) {
      spawnParticle(Math.random() * w, h * (0.4 + Math.random() * 0.6), {
        vy: 14 + Math.random() * 44,
        spreadX: 46,
      });
    }
    ensureRunning();
  };

  const handleMouseMove = (e) => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      active: true,
    };
  };

  const handleMouseLeave = () => {
    hoveredRef.current = false;
    pointerRef.current.active = false;
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative ${className}`}
      style={style}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      <div className={`relative z-10 w-full h-full ${innerClassName}`}>
        {children}
      </div>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-30"
        style={{
          left: -bleed,
          top: -bleed,
          width: `calc(100% + ${bleed * 2}px)`,
          height: `calc(100% + ${bleed * 2}px)`,
        }}
      />
    </div>
  );
};

export default SandDustBlock;
