import React, { useState, useEffect, useRef } from "react";

const SandHoverButton = ({ children, className = "", onClick, ...props }) => {
  const [particles, setParticles] = useState([]);
  const requestRef = useRef();
  const isHovered = useRef(false);

  const createParticle = (x) => ({
    id: Math.random() + performance.now(),
    x,
    y: 0,
    vx: (Math.random() - 0.5) * 1.5,
    vy: Math.random() * 2.5 + 1,
    life: 1,
    size: Math.random() * 3.5 + 1,
  });

  const update = () => {
    if (isHovered.current) {
      setParticles(prev => {
        const next = prev
          .map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            life: p.life - 0.025,
          }))
          .filter(p => p.life > 0);

        if (Math.random() > 0.4) {
          next.push(createParticle(Math.random() * 100));
        }
        return next;
      });
    } else {
      setParticles(prev => {
        const next = prev
          .map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            life: p.life - 0.06,
          }))
          .filter(p => p.life > 0);
        return next;
      });
    }
    requestRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current);
  }, []);

  const handleClick = (e) => {
    // Dust burst on click
    const burst = Array.from({ length: 12 }, () => createParticle(50));
    setParticles(prev => [...prev, ...burst]);
    if (onClick) onClick(e);
  };

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => { isHovered.current = true; }}
      onMouseLeave={() => { isHovered.current = false; }}
    >
      <button
        onClick={handleClick}
        className={`relative z-10 overflow-visible transition-transform active:scale-95 ${className}`}
        {...props}
      >
        {children}
      </button>

      {/* Golden-amber Sand Grain Container */}
      <div className="absolute inset-x-0 bottom-0 pointer-events-none overflow-visible z-20">
        {particles.map(p => (
          <div
            key={p.id}
            className="absolute bg-amber-500 rounded-full shadow-[0_0_6px_rgba(224,122,44,0.8)]"
            style={{
              left: `${p.x}%`,
              top: `${p.y}px`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.life,
              transform: `scale(${p.life})`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default SandHoverButton;
