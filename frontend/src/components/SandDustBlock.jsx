import React, { useEffect, useRef, useCallback } from "react";

const SAND_PALETTE = [
  "#E5CDA8", // pale sun-bleached quartz grain
  "#D8B48A", // light desert sand
  "#C89B6C", // warm ochre grain
  "#B68052", // Arrakis sandstone
  "#9E6A40", // weathered sienna
  "#82522E", // shaded dune sand
  "#6C4326", // deep umber grit
];

/**
 * Wraps any block/card so hovering sheds realistic matte desert sand grains,
 * and incrementing `burstKey` triggers a dry sand burst.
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
    const color = SAND_PALETTE[Math.floor(Math.random() * SAND_PALETTE.length)];
    const x =
      originX !== undefined
        ? originX
        : Math.random() * w;
    const y =
      originY !== undefined
        ? originY
        : h * (0.35 + Math.random() * 0.65);
    const isDustMote = Math.random() < 0.25;

    particlesRef.current.push({
      x,
      y,
      vx: (Math.random() - 0.45) * (options.spreadX ?? 34) + (options.wind ?? 18),
      vy: options.vy ?? (isDustMote ? 10 + Math.random() * 24 : 36 + Math.random() * 78),
      size: options.size ?? (isDustMote ? 1.8 + Math.random() * 2.2 : 0.9 + Math.random() * 1.9),
      stretch: isDustMote ? 1 : 0.7 + Math.random() * 0.85,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 6,
      life: 1,
      decay: options.decay ?? (isDustMote ? 0.85 + Math.random() * 0.6 : 0.6 + Math.random() * 0.55),
      color,
      isDustMote,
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

      // Update & draw realistic matte sand grains
      const alive = [];
      for (let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        p.vy += (p.isDustMote ? 22 : 165) * dt; // Dry sand falls crisply, dust drifts
        p.vx += (p.isDustMote ? 14 : 6) * dt; // Gentle desert breeze
        p.vx *= 1 - 0.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed * dt;
        p.life -= p.decay * dt;

        if (p.life <= 0) continue;
        alive.push(p);

        const alpha = Math.max(0, p.life * (p.isDustMote ? 0.28 : 0.88));
        const drawX = p.x + bleed;
        const drawY = p.y + bleed;
        const r = Math.max(0.55, p.size * (p.isDustMote ? 1.1 : 0.72 + 0.28 * p.life));

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.isDustMote) {
          ctx.beginPath();
          ctx.arc(drawX, drawY, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(p.rot);
          ctx.fillRect(-r, -r * p.stretch * 0.5, r * 2, r * p.stretch);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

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
